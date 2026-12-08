const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  bundleSizes,
  previousReleaseTag,
  renderBrowserSize,
} = require('../release-browser-size.cjs');

const report = {
  schemaVersion: 1,
  version: '3.2.0',
  methodology: {
    bundler: 'esbuild 0.25.12', fixtureSha256: 'fixture', compression: 'gzip/zlib 1.3.1', polyfillVersion: '0.5.1',
  },
  metrics: {
    nativeInitial: 16_384,
    nativeOptional: 8_192,
    defaultInitial: 17_408,
    defaultFallback: 40_960,
    defaultOptional: 9_216,
    relativeTimeInitial: 1_024,
    businessDaysInitial: 2_048,
    timeSlotsInitial: 3_072,
  },
};

test('counts the initial and fallback graphs without charging their shared chunks to optional imports', () => {
  const staticImport = (path) => ({ path, kind: 'import-statement' });
  const dynamicImport = (path) => ({ path, kind: 'dynamic-import' });
  const outputs = {
    'entry.js': { imports: [staticImport('shared.js'), dynamicImport('fallback.js'), dynamicImport('optional.js')] },
    'shared.js': { imports: [] },
    'fallback.js': { imports: [staticImport('polyfill.js'), staticImport('shared.js')] },
    'polyfill.js': { imports: [], inputs: { 'node_modules/@js-temporal/polyfill/dist/index.esm.js': {} } },
    'optional.js': { imports: [staticImport('shared.js')] },
  };
  const sizes = { 'entry.js': 16, 'shared.js': 4, 'fallback.js': 3, 'polyfill.js': 30, 'optional.js': 7 };
  expect(bundleSizes(outputs, sizes, 'entry.js')).toEqual({ initialGzip: 20, fallbackGzip: 33, optionalGzip: 7 });
});

test('finds the preceding stable tag, including when rerunning a release', () => {
  expect(previousReleaseTag('3.10.0', ['v3.10.0', 'v3.9.1', 'v3.9.0', 'v3.11.0', 'v3.10.0-rc.1']))
    .toBe('v3.9.1');
  expect(previousReleaseTag('1.0.0', ['v1.0.0', 'first', 'v1.0.0-rc.1'])).toBeNull();
});

test('renders gzip metrics and deltas against a comparable preceding release', () => {
  const previous = { ...report, version: '3.1.0', metrics: { ...report.metrics, nativeInitial: 16_512 } };
  const markdown = renderBrowserSize(report, previous);
  expect(markdown).toContain('vs. v3.1.0');
  expect(markdown).toContain('| Native entry, initial | 16.0 KiB | −128 B |');
  expect(markdown).toContain('| Default entry, Temporal fallback | 40.0 KiB | 0 B |');
  expect(markdown).toContain('| Default entry, optional lazy chunks | 9.0 KiB | 0 B |');
  expect(markdown).toContain('| `timeSlots`, added to initial download | 3.0 KiB | 0 B |');
});

test('omits the comparison for missing or incompatible previous measurements', () => {
  expect(renderBrowserSize(report)).not.toContain('vs. v');
  for (const previous of [
    { ...report, version: '3.1.0', schemaVersion: 2 },
    { ...report, version: '3.1.0', methodology: { ...report.methodology, fixtureSha256: 'changed' } },
    { ...report, version: '3.1.0', methodology: { ...report.methodology, polyfillVersion: '0.6.0' } },
    { ...report, version: { toString: 'invalid' } },
    { ...report, version: '3.1.0', metrics: {} },
    report,
  ]) {
    expect(renderBrowserSize(report, previous)).not.toContain('vs. v');
  }
});

test.each([
  ['has invalid JSON', '{"truncated":'],
  ['belongs to another release', JSON.stringify({ ...report, version: '3.0.0' })],
  ['has an invalid version', JSON.stringify({ ...report, version: { toString: 'invalid' } })],
])('publishes the current metrics even if the optional previous attachment %s', (_problem, attachment) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'atemporal-size-report-'));
  try {
    const current = path.join(directory, 'current.json');
    const previous = path.join(directory, 'previous.json');
    fs.writeFileSync(current, JSON.stringify(report));
    fs.writeFileSync(previous, attachment);
    const args = [require.resolve('../release-browser-size.cjs'), 'markdown', current, previous, 'v3.1.0'];
    const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('| Native entry, initial | 16.0 KiB |');
    expect(result.stdout).not.toContain('vs. v');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
