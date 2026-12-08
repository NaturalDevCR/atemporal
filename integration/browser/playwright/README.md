# Packed browser contracts

Run from the repository root with the project's Node and pnpm versions.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run pack:artifact
pnpm run fixtures:browser
```

The runner installs the npm tarball into a disposable copy of this fixture,
builds it with Vite, and runs Playwright against the production build in
Chromium, Firefox, and WebKit. Playwright downloads its pinned browsers if
needed. On Linux, use `pnpm run fixtures:browser --with-deps` to install the
required system libraries as well.

CI uses the official Playwright image pinned to the fixture version. The
image already contains the browsers and system libraries.

Each browser runs with Temporal hidden to exercise the default fallback, then
with its runtime untouched to check the default and native entry points.
Playwright saves the per-browser results in `test-results/summary.json` and
failure traces in the same directory. Find both in
`tmp/integration-fixtures/browser/playwright/test-results/`.
