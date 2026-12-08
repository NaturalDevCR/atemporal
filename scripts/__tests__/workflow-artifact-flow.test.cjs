const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const workflow = (name) => fs.readFileSync(path.join(root, '.github', 'workflows', name), 'utf8');
const script = (name) => fs.readFileSync(path.join(root, 'scripts', name), 'utf8');
const fixture = (...segments) => fs.readFileSync(path.join(root, 'integration', ...segments), 'utf8');

function matches(text, expression) {
  return text.match(expression) || [];
}

function jobBlock(workflowText, jobName) {
  const start = workflowText.indexOf(`  ${jobName}:`);

  if (start === -1) {
    throw new Error(`Missing ${jobName} job`);
  }

  const remaining = workflowText.slice(start + 1);
  const nextJobOffset = remaining.search(/\n {2}\S/);
  const nextJob = nextJobOffset === -1 ? -1 : start + 1 + nextJobOffset;

  return workflowText.slice(start, nextJob === -1 ? undefined : nextJob);
}

describe('release artifact workflow contracts', () => {
  test('v3 receives CI while publication stays on the stable branch', () => {
    const ci = workflow('ci.yml');
    expect(ci).toMatch(/push:\s+branches: \[main, codex\/v3\.0\.0\]/);
    expect(ci).toMatch(/pull_request:\s+branches: \[main, codex\/v3\.0\.0, 'codex\/v3-\*'\]/);
    expect(workflow('release.yml')).toMatch(/push:\s+branches: \[main\]/);
    expect(jobBlock(workflow('release.yml'), 'publish-npm')).toContain("github.ref == 'refs/heads/main'");
  });

  test('release manifest contains package versions without metadata entries', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, '.release-please-manifest.json'), 'utf8'));
    const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

    expect(Object.keys(manifest)).toEqual(['.']);
    expect(manifest['.']).toBe(packageJson.version);
    expect(manifest['.']).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('repository workflows install root dependencies through pnpm', () => {
    for (const name of ['ci.yml', 'integration.yml', 'hosted-baseline-capture.yml', 'mutation.yml', 'deploy-docs.yml']) {
      const source = workflow(name);

      expect(source).toContain('corepack enable');
      expect(source).toContain('cache: pnpm');
      expect(source).toContain('pnpm install --frozen-lockfile');
      expect(source).not.toMatch(/^\s*- run: npm ci/m);
    }
  });

  test('pnpm is installed before setup-node initializes a pnpm cache', () => {
    const workflows = fs.readdirSync(path.join(root, '.github', 'workflows'))
      .filter((name) => name.endsWith('.yml'))
      .map(workflow)
      .join('\n');

    const cacheUses = matches(workflows, /cache: pnpm/g);

    expect(cacheUses.length).toBeGreaterThan(0);
    expect(matches(workflows, /pnpm\/action-setup@v6\.\d+\.\d+[\s\S]{0,350}?cache: pnpm/g)).toHaveLength(cacheUses.length);
  });

  test('repository workflows use the reviewed GitHub Actions major versions', () => {
    const workflows = fs.readdirSync(path.join(root, '.github', 'workflows'))
      .filter((name) => name.endsWith('.yml'))
      .map(workflow)
      .join('\n');

    for (const action of [
      'actions/checkout@v7',
      'actions/setup-node@v7',
      'pnpm/action-setup@v6.',
      'actions/upload-artifact@v7',
      'actions/download-artifact@v8',
      'codecov/codecov-action@v7',
      'gitleaks/gitleaks-action@v3',
      'actions/github-script@v9',
      'googleapis/release-please-action@v5',
      'softprops/action-gh-release@v3',
    ]) {
      expect(workflows).toContain(action);
    }
  });

  test('mutation smoke check passes Stryker flags directly through pnpm', () => {
    const mutation = workflow('mutation.yml');

    expect(mutation).toContain('pnpm run test:mutation --dryRunOnly');
    expect(mutation).not.toContain('pnpm run test:mutation -- --dryRunOnly');
  });

  test('Jest flags pass directly through pnpm scripts', () => {
    const workflows = ['ci.yml', 'integration.yml', 'release.yml'].map(workflow).join('\n');

    expect(workflows).not.toContain('pnpm run test:ci -- --');
  });

  test('Node 26 validates both the polyfill test environment and native Temporal runtime', () => {
    const ci = workflow('ci.yml');
    const jestConfig = fs.readFileSync(path.join(root, 'jest.config.ts'), 'utf8');

    expect(jestConfig).toContain("setupFiles: ['<rootDir>/jest.temporal-test.setup.ts']");
    expect(ci).toContain('- run: pnpm run build\n      - name: Run unit, integration, property, fuzz, and telemetry tests');
    expect(jobBlock(ci, 'coverage')).toContain('- run: pnpm run build');
    expect(ci).toContain('node scripts/check-native-temporal.cjs');
    expect(ci).toContain("if: matrix.node-version == '26.x'");
  });

  test('the production benchmark can initialize asynchronous ESM before measuring', () => {
    const build = jobBlock(workflow('ci.yml'), 'build');
    expect(build).toContain('benchmarks/bench.ts 1 > reports/benchmark-smoke.json');
    expect(build).toContain('test "${{ steps.benchmark-smoke.outcome }}" = success');
    for (const name of ['integration.yml', 'release.yml']) {
      const contents = workflow(name);
      expect(contents).toContain('pnpm run check:loading');
      expect(contents).toContain('pnpm run check:native');
      expect(contents).toContain('test "${{ steps.temporal.outcome }}" = success');
    }
  });

  test('release validates and publishes its single packed artifact', () => {
    const release = workflow('release.yml');

    expect(matches(release, /pnpm run pack:artifact/g)).toHaveLength(1);
    expect(release).toContain("require('./artifacts/package-artifact.json').path");
    expect(release).toContain('npm publish "$(node -p');
    expect(release.indexOf('assert.equal(digest, artifact.sha512)')).toBeLessThan(
      release.indexOf('npm publish "$(node -p'),
    );
  });

  test('a manual release can publish only the checked-in package version', () => {
    const release = workflow('release.yml');

    expect(release).toContain('workflow_dispatch:');
    expect(release).toContain('release_version:');
    const releaseJob = jobBlock(release, 'plan-release');
    expect(releaseJob).toContain("if: github.ref == 'refs/heads/main'");
    expect(releaseJob).toContain('RELEASE_VERSION: ${{ inputs.release_version }}');
    expect(releaseJob).toContain('test "$RELEASE_VERSION" = "$package_version"');
    expect(releaseJob.split('run: |')[1]).not.toContain('${{ inputs.release_version }}');
    expect(releaseJob).toContain('test "$package_version" = "$manifest_version"');
    expect(releaseJob).toContain('test "$(git rev-parse "${tag_ref}^{commit}")" = "$GITHUB_SHA"');
    expect(releaseJob).toContain('version: ${{ steps.version.outputs.version }}');
  });

  test('publish job only publishes the metadata-selected local tarball', () => {
    const publish = jobBlock(workflow('release.yml'), 'publish-npm');

    expect(publish).not.toMatch(/pnpm run build|npm pack/);
    expect(publish).toContain(
      'npm publish "$(node -p "require(\'./artifacts/package-artifact.json\').path")" --access public --tag latest',
    );
    expect(matches(publish, /npm publish /g)).toHaveLength(1);
    expect(publish).toContain('assert.equal(digest, artifact.sha512)');
    expect(publish).toContain('dist.integrity');
    expect(publish).toContain("node-version: '24.12.0'");
    expect(publish).not.toContain('NODE_AUTH_TOKEN');
    expect(publish).not.toContain('--provenance');
  });

  test('release validation and SBOM generation install through pnpm', () => {
    const release = workflow('release.yml');

    for (const name of ['release-validation', 'attach-sbom']) {
      const job = jobBlock(release, name);
      expect(job).toContain('cache: pnpm');
      expect(job).toContain('corepack enable');
      expect(job).toContain('pnpm install --frozen-lockfile');
      expect(job).not.toMatch(/^\s*- run: npm ci/m);
    }
  });

  test('release publication succeeds before GitHub release finalization and SBOM upload', () => {
    const release = workflow('release.yml');
    const attachSbom = jobBlock(release, 'attach-sbom');

    expect(jobBlock(release, 'release-please')).toContain('skip-github-release: true');
    expect(attachSbom).toContain('needs: [plan-release, publish-npm]');
    expect(attachSbom).toContain("needs.publish-npm.result == 'success'");
    expect(attachSbom).toContain('target_commitish: ${{ github.sha }}');
  });

  test('publishes browser measurements and benchmark evidence from the validation run', () => {
    const release = workflow('release.yml');
    const validation = jobBlock(release, 'release-validation');
    const attach = jobBlock(release, 'attach-sbom');

    expect(validation).toContain('node scripts/release-browser-size.cjs measure > reports/atemporal-browser-size.json');
    expect(attach).toContain('name: release-validation-evidence');
    expect(attach).toContain('node scripts/release-browser-size.cjs markdown release-evidence/reports/atemporal-browser-size.json');
    const uploadFiles = attach.slice(attach.indexOf('          files: |'));
    expect(uploadFiles).toContain('release-evidence/reports/atemporal-browser-size.json');
    expect(uploadFiles).toContain('release-evidence/reports/size-report.json');
    expect(uploadFiles).toContain('release-evidence/bench-out.json');
  });

  test('package metadata emits an npm-valid local artifact path', () => {
    const producer = script('create-package-artifact.cjs');

    expect(producer).toContain("path: `./${path.relative(projectRoot, tarballPath)}`");
  });

  test('pull requests gate packed-artifact contracts but defer performance gating', () => {
    const ci = workflow('ci.yml');

    expect(ci).toContain('contract-fixtures:');
    expect(ci).toContain('pnpm run fixtures:contract');
    expect(ci).toContain('FIXTURE_TYPESCRIPT_VERSION: ${{ matrix.typescript-version }}');
    expect(ci).not.toContain('npm install --prefix "${fixture}"');
    expect(ci).not.toContain('bench:gate');
    expect(ci).not.toContain('perf-gate:');
  });

  test('browser CI uses the official runtime matching the locked Playwright version', () => {
    const { devDependencies } = JSON.parse(fixture('browser', 'playwright', 'package.json'));
    const browserJob = jobBlock(workflow('ci.yml'), 'browser-fixtures');

    expect(browserJob).toContain(`image: mcr.microsoft.com/playwright:v${devDependencies['@playwright/test']}-noble@sha256:`);
    expect(browserJob).toContain('options: --user pwuser');
    expect(browserJob).toContain('node scripts/run-fixtures.cjs browser');
    expect(browserJob).not.toContain('--with-deps');
  });

  test('PR build evidence retains canonical metafiles even after a later failure', () => {
    const build = jobBlock(workflow('ci.yml'), 'build');

    expect(build).toContain('integration/canonical-bundle/dist/*.meta.json');
    expect(build).toMatch(/Upload size reports[\s\S]*?if: always\(\)/);
  });

  test('scheduled validation retains benchmark evidence without creating a baseline', () => {
    const integration = workflow('integration.yml');

    expect(integration).toContain("cron: '0 6 * * 1'");
    expect(integration).toContain('pnpm run bench:gate');
    expect(integration).toContain('reviewed-performance-baseline');
    expect(integration).not.toMatch(/(?:cp|mv|tee)\s+.*benchmarks\/baseline\.json/);
    expect(integration).toMatch(/set -o pipefail|>\s*bench-out\.json/);
    expect(workflow('release.yml')).toMatch(/set -o pipefail|>\s*bench-out\.json/);
  });

  test('manual hosted baseline capture is pinned and cannot commit a baseline', () => {
    const capture = workflow('hosted-baseline-capture.yml');

    expect(capture).toContain('workflow_dispatch:');
    expect(capture).toContain('runs-on: ubuntu-24.04');
    expect(capture).toContain("node-version: '24.12.0'");
    expect(capture).toContain('timeout-minutes: 15');
    expect(capture).toContain('artifacts/proposed-performance-baseline.json');
    expect(capture).toContain('proposed-hosted-performance-baseline');
    expect(capture).not.toMatch(/(?:git\s+(?:add|commit|push)|benchmarks\/baseline\.json)/);
  });

  test('weekly and release evidence retain canonical and extended-bundler diagnostics', () => {
    for (const name of ['integration.yml', 'release.yml']) {
      const contents = workflow(name);

      expect(contents).toContain('integration/canonical-bundle/dist/*.meta.json');
      expect(contents).toContain('reports/bundler-diagnostics/');
      expect(contents).toContain('if: always()');
    }

    expect(fixture('extended', 'vite', 'vite.config.ts')).toContain('ATEMPORAL_DIAGNOSTICS_DIR');
    expect(fixture('extended', 'webpack', 'webpack.config.cjs')).toContain('ATEMPORAL_DIAGNOSTICS_DIR');
    expect(script('run-fixtures.cjs')).toContain("'reports', 'bundler-diagnostics'");
  });

  test('supply-chain ADR describes performance validation as weekly and release-only', () => {
    const adr = fs.readFileSync(path.join(root, 'docs', 'adr', '0007-supply-chain-hardening.md'), 'utf8');

    expect(adr).toMatch(/weekly\s+integration validation and release validation/);
    expect(adr).not.toContain('Performance regressions are caught at PR time');
  });
});
