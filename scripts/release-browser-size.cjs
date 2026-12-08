'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { ensureCanonicalDependencies, gzipOptions, gzipSize } = require('./measure-release-artifact.cjs');

const root = path.resolve(__dirname, '..');
const fixture = path.join(root, 'integration/canonical-bundle');
const schemaVersion = 1;
const polyfillEntry = 'node_modules/@js-temporal/polyfill/dist/index.esm.js';
const bundleOptions = {
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  entryNames: 'entry',
  preserveSymlinks: true,
};
const date = "atemporal('2024-07-15T12:00:00Z', 'America/Costa_Rica')";
const baseOperation = `export const formatted = ${date}.format('YYYY-MM-DD HH:mm');`;
const plugins = {
  relativeTime: `${date}.fromNow()`,
  businessDays: `${date}.isBusinessDay()`,
  timeSlots: `atemporal.findAvailableSlots({
    range: { start: '2024-07-15T09:00:00-06:00', end: '2024-07-15T10:00:00-06:00' },
    duration: { minutes: 30 },
    busySlots: [],
  })`,
};
const metrics = {
  nativeInitial: 'Native entry, initial',
  nativeOptional: 'Native entry, optional lazy chunks',
  defaultInitial: 'Default entry, initial',
  defaultFallback: 'Default entry, Temporal fallback',
  defaultOptional: 'Default entry, optional lazy chunks',
  relativeTimeInitial: '`relativeTime`, added to initial download',
  businessDaysInitial: '`businessDays`, added to initial download',
  timeSlotsInitial: '`timeSlots`, added to initial download',
};

function bundleSizes(outputs, gzipBytes, entryOutput) {
  function staticGraph(entry) {
    const files = new Set();
    function visit(file) {
      if (files.has(file)) return;
      files.add(file);
      for (const imported of outputs[file].imports) {
        if (!imported.external && imported.kind !== 'dynamic-import') visit(imported.path);
      }
    }
    visit(entry);
    return files;
  }

  const initial = staticGraph(entryOutput);
  const fallback = new Set();
  for (const file of initial) {
    for (const imported of outputs[file].imports) {
      if (imported.external || imported.kind !== 'dynamic-import') continue;
      const additional = [...staticGraph(imported.path)].filter((dependency) => !initial.has(dependency));
      const hasPolyfill = additional.some((dependency) => Object.keys(outputs[dependency].inputs || {})
        .some((input) => input.includes('node_modules/@js-temporal/polyfill/')));
      if (hasPolyfill) additional.forEach((dependency) => fallback.add(dependency));
    }
  }
  const measure = (files) => [...files].reduce((sum, file) => sum + gzipBytes[file], 0);
  const optional = Object.keys(outputs).filter((file) => !initial.has(file) && !fallback.has(file));
  return { initialGzip: measure(initial), fallbackGzip: measure(fallback), optionalGzip: measure(optional) };
}

function fixtureSource(entry, plugin) {
  const imports = [`import atemporal from '${entry}';`];
  const operations = [baseOperation];
  if (plugin) {
    imports.push(`import plugin from '${entry}/plugins/${plugin}';`, 'atemporal.extend(plugin);');
    operations.push(`export const result = ${plugins[plugin]};`);
  }
  return [...imports, ...operations].join('\n');
}

function measureBrowserSize() {
  ensureCanonicalDependencies();
  const esbuild = require(path.join(fixture, 'node_modules/esbuild'));
  const polyfillPath = path.join(fixture, 'node_modules/@js-temporal/polyfill');
  const polyfillVersion = require(path.join(polyfillPath, 'package.json')).version;
  const sources = {
    native: fixtureSource('atemporal/native'),
    default: fixtureSource('atemporal'),
    ...Object.fromEntries(Object.keys(plugins).map((plugin) => [plugin, fixtureSource('atemporal', plugin)])),
  };
  const fixtureLockSha256 = createHash('sha256').update(fs.readFileSync(path.join(fixture, 'pnpm-lock.yaml'))).digest('hex');
  const fixtureConfig = { bundleOptions, fixtureLockSha256, gzipOptions, polyfillEntry, sources };
  const methodology = {
    bundler: `esbuild ${esbuild.version}`,
    compression: `gzip/zlib ${process.versions.zlib}`,
    fixtureSha256: createHash('sha256').update(JSON.stringify(fixtureConfig)).digest('hex'),
    polyfillVersion,
    ...fixtureConfig,
  };
  const bundles = {};
  for (const [name, contents] of Object.entries(sources)) {
    const result = esbuild.buildSync({
      ...bundleOptions,
      absWorkingDir: fixture,
      stdin: { contents, resolveDir: fixture, sourcefile: 'entry.mjs' },
      outdir: 'dist/public-size',
      alias: { '@js-temporal/polyfill': path.join(fixture, polyfillEntry) },
      metafile: true,
      write: false,
      logLevel: 'silent',
    });
    const output = Object.keys(result.metafile.outputs).find((file) => result.metafile.outputs[file].entryPoint === 'entry.mjs');
    assert.ok(output, `Missing initial browser bundle for ${name}`);
    const gzipBytes = Object.fromEntries(result.outputFiles.map((file) =>
      [path.relative(fixture, file.path).split(path.sep).join('/'), gzipSize(file.contents)]));
    bundles[name] = bundleSizes(result.metafile.outputs, gzipBytes, output);
  }
  assert.equal(bundles.native.fallbackGzip, 0, 'Native entry emitted a Temporal fallback');
  assert.ok(bundles.default.fallbackGzip > 0, 'Default entry did not emit a separate Temporal fallback');
  return {
    schemaVersion,
    version: require(path.join(root, 'package.json')).version,
    methodology,
    metrics: {
      nativeInitial: bundles.native.initialGzip,
      nativeOptional: bundles.native.optionalGzip,
      defaultInitial: bundles.default.initialGzip,
      defaultFallback: bundles.default.fallbackGzip,
      defaultOptional: bundles.default.optionalGzip,
      ...Object.fromEntries(Object.keys(plugins).map((plugin) =>
        [`${plugin}Initial`, bundles[plugin].initialGzip - bundles.default.initialGzip])),
    },
  };
}

function releaseParts(version) {
  if (typeof version !== 'string') return undefined;
  return /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number);
}

function compareReleases(left, right) {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

function previousReleaseTag(version, tags) {
  const current = releaseParts(version);
  assert.ok(current, 'Expected a stable release version');
  const previous = tags.filter((tag) => tag.startsWith('v')).map((tag) => releaseParts(tag.slice(1)))
    .filter((parts) => parts && compareReleases(parts, current) < 0)
    .sort((left, right) => compareReleases(right, left))[0];
  return previous ? `v${previous.join('.')}` : null;
}

function renderBrowserSize(report, previous) {
  const current = releaseParts(report.version);
  assert.ok(current, 'Expected a stable release report version');
  const prior = previous && releaseParts(previous.version);
  const comparable = prior && compareReleases(prior, current) < 0 &&
    report.schemaVersion === previous.schemaVersion &&
    ['bundler', 'compression', 'fixtureSha256', 'polyfillVersion']
      .every((key) => report.methodology[key] === previous.methodology?.[key]) &&
    Object.keys(metrics).every((key) => Number.isSafeInteger(previous.metrics?.[key]));
  const lines = [
    '### Browser bundle size',
    '',
    'Minified browser ESM with code splitting. Initial, fallback, and optional lazy chunks count distinct gzip downloads.',
    '',
    `| Measurement | Size${comparable ? ` | vs. v${previous.version}` : ''} |`,
    `| --- | ---:${comparable ? ' | ---:' : ''} |`,
  ];
  for (const [key, label] of Object.entries(metrics)) {
    const bytes = report.metrics[key];
    assert.ok(Number.isSafeInteger(bytes), `Missing browser size for ${key}`);
    const delta = comparable ? bytes - previous.metrics[key] : 0;
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
    const change = comparable ? ` | ${sign}${Math.abs(delta)} B` : '';
    lines.push(`| ${label} | ${(bytes / 1024).toFixed(1)} KiB${change} |`);
  }
  return lines.join('\n');
}

if (require.main === module) {
  const [command, input, previous, previousTag] = process.argv.slice(2);
  const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  if (command === 'measure') {
    console.log(JSON.stringify(measureBrowserSize(), null, 2));
  } else if (command === 'previous') {
    const tags = fs.readFileSync(0, 'utf8').trim().split(/\s+/);
    console.log(previousReleaseTag(input, tags) || '');
  } else if (command === 'markdown') {
    const report = readJson(input);
    if (process.env.RELEASE_VERSION) {
      assert.equal(report.version, process.env.RELEASE_VERSION, 'Browser size report belongs to a different release');
    }
    let priorReport;
    if (previous) {
      try {
        priorReport = readJson(previous);
      } catch (error) {
        if (error instanceof SyntaxError) console.warn('Skipping invalid previous release size report');
        else if (error.code !== 'ENOENT') throw error;
      }
    }
    if (priorReport && previousTag && priorReport.version !== previousTag.slice(1)) {
      console.warn(`Skipping browser size report from a different version than ${previousTag}`);
      priorReport = undefined;
    }
    console.log(renderBrowserSize(report, priorReport));
  } else {
    throw new Error('Expected measure, previous <version>, or markdown <report> [previous-report] [previous-tag]');
  }
}

module.exports = { bundleSizes, previousReleaseTag, renderBrowserSize };
