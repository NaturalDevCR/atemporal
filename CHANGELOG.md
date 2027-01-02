# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## [3.3.0](https://github.com/NaturalDevCR/atemporal/compare/v3.2.0...v3.3.0) (2027-01-02)

### Features

- Pass `limit: 1` to `findAvailableSlots()` to get the first available start, or a larger positive integer to get several. Fixed intervals now skip busy periods while keeping the original start schedule.
- Use `.previousBusinessDay()` to find the last working day before a date, respecting configured holidays and weekends.

### Bug fixes

- The callable factory rejects impossible ISO dates and invalid offsets. It accepts minute precision, fractional seconds up to nine digits, and named time zones in brackets.
- Relative days and time-only inputs follow the requested zone and refresh at local midnight.
- Business-day arithmetic skips missing local dates without looping and preserves the original clock time across weekend clock changes.
- `.startOf('hour')` respects the second occurrence of a partially repeated hour. Availability searches stop safely at the latest representable instant.

### Maintenance

- Update development and integration dependencies and add regression coverage for scheduling and parsing ([#123](https://github.com/NaturalDevCR/atemporal/pull/123)).

## [3.2.0](https://github.com/NaturalDevCR/atemporal/compare/v3.1.0...v3.2.0) (2026-12-08)


### Features

* publish release metrics and reservation demo ([#112](https://github.com/NaturalDevCR/atemporal/issues/112)) ([65aeeb6](https://github.com/NaturalDevCR/atemporal/commit/65aeeb6e636f3d5e45727f2356cc27be863a9186))

## [3.1.0](https://github.com/NaturalDevCR/atemporal/compare/v3.0.0...v3.1.0) (2026-11-23)

### Features

- Add `.toISOString()` for UTC serialization matching native `Date.toISOString()`,
  and document how it differs from offset-preserving `.toString()` when storing
  and sorting date strings ([#103](https://github.com/NaturalDevCR/atemporal/pull/103), fixes [#102](https://github.com/NaturalDevCR/atemporal/issues/102)).

### Maintenance

- Update the OSV Scanner GitHub Action to 2.7.1 ([#99](https://github.com/NaturalDevCR/atemporal/pull/99)).
- Update the fast-check development dependency to 4.10.3 ([#104](https://github.com/NaturalDevCR/atemporal/pull/104)).

## [3.0.0] (2026-11-17)

### Breaking Changes

- The default ESM entry and ESM plugin subpaths now require top-level await
  (ES2022). Atemporal imports the Temporal polyfill dynamically only when a
  complete global Temporal implementation is unavailable. Date operations remain
  synchronous after import. Use `atemporal/compat` and matching
  `atemporal/compat/plugins/*` paths for ES2020 and tools without top-level await.
- CommonJS remains synchronous and requires the polyfill only on the fallback
  path. `atemporal/native` and matching plugin subpaths require global Temporal
  and never import the polyfill.

- Default and native roots no longer re-export the three bundled plugins or
  overlap helpers/errors. Use explicit `plugins/*` imports; `atemporal/compat`
  retains the legacy root exports. Installed methods and lazy loading are unchanged.

### Improvements

- Separate formatter/cache runtime state from optional analysis and tuning tools.
  Remove unused token pooling and empty per-format scopes; preserve diagnostic
  field names with deprecated zero-valued pool statistics.

- Route synchronous construction directly through the shared parse engine,
  excluding async coordination and optimization reports from the default core.
  Add pinned source attribution and initial/total core size gates.

- Reduce the pinned native source fixture from 149,911 to 126,742 initial
  minified bytes (15.5%) and from 38,118 to 31,151 initial gzip bytes (18.3%).
  Total minified output falls from 170,602 to 152,914 bytes (10.4%); optional
  plugin chunks remain available. These measurements exclude the Temporal fallback.
- Keep production ESM benchmarks compatible with asynchronous module initialization
  and check loading/declarations during weekly and release validation.
- Publish self-contained Temporal types compatible with TypeScript 5.4+.
- Preserve plugin declaration merging in CommonJS and ESM declarations.
- Verify implementation loading, native and fallback runtime paths, package
  contracts, and initial versus total browser bundle sizes.

## [2.1.0](https://github.com/NaturalDevCR/atemporal/compare/v2.0.3...v2.1.0) (2026-11-16)

### Bug Fixes

- Anchor calendar differences at the comparison date so complete months and years, including leap years, are preserved in integer and fractional results ([#92](https://github.com/NaturalDevCR/atemporal/pull/92), fixes [#89](https://github.com/NaturalDevCR/atemporal/issues/89)).
- Calculate days and weeks correctly across daylight saving transitions. Supply the calendar reference when totaling comparison-engine durations.
- Isolate comparison-engine cache entries by time zone, calendar, duration balancing, and rounding options.

### Security and Maintenance

- Update the Next.js integration fixture to 16.4.5 to address the November security advisories ([#91](https://github.com/NaturalDevCR/atemporal/pull/91)).
- Update Vite to 8.3.8, Vue to 3.5.45, and pnpm/action-setup to 6.1.1 ([#90](https://github.com/NaturalDevCR/atemporal/pull/90), [#87](https://github.com/NaturalDevCR/atemporal/pull/87), [#85](https://github.com/NaturalDevCR/atemporal/pull/85)).
- Keep dependency checks compatible with patched releases and remove invalid metadata from the release manifest.

## [2.0.3](https://github.com/NaturalDevCR/atemporal/compare/v2.0.2...v2.0.3) (2026-11-06)

### Bug Fixes

- Keep date parsing, formatting, differences, and overlap caches isolated by input and time zone.
- Preserve local times, DST policies, offsets, and calendars in the strict parser and Temporal constructors.
- Reject non-progressing time slots and business-day configurations. Use exact range endpoints and calendar boundaries across DST changes.
- Bound custom format parsing and match consecutive spaces as a single separator.
- Recognize wrappers and plugins across CommonJS and ESM, and accept polyfill instants on native Temporal runtimes.

### Maintenance

- Update development dependencies and patch the `deepmerge` copy used by Jest.
- Validate the release tarball before publishing it to npm and creating the GitHub release.

## [2.0.2](https://github.com/NaturalDevCR/atemporal/compare/v2.0.1...v2.0.2) (2026-10-25)


### Bug Fixes

* **security:** patch dependency and CodeQL alerts ([#79](https://github.com/NaturalDevCR/atemporal/issues/79)) ([70c82e5](https://github.com/NaturalDevCR/atemporal/commit/70c82e50642536d5b1665c27d8e7c881875cc737))

## [2.0.1](https://github.com/NaturalDevCR/atemporal/compare/v2.0.0...v2.0.1) (2026-10-10)


### Bug Fixes

* **security:** bump stale transitive overrides to patched releases ([374d128](https://github.com/NaturalDevCR/atemporal/commit/374d1280206460bc62d4ff739022c34d26a868d3))
* **security:** bump stale transitive overrides to patched releases ([f9d0930](https://github.com/NaturalDevCR/atemporal/commit/f9d093004f3397ddb124445b57439e74cefa7ba3))
* **security:** consolidate dependency updates ([088bf52](https://github.com/NaturalDevCR/atemporal/commit/088bf521359956086200d33fecb21bc6796b5612))

## [2.0.0](https://github.com/NaturalDevCR/atemporal/compare/v1.5.0...v2.0.0) (2026-07-22)


### ⚠ BREAKING CHANGES

* require Node 22 or newer

### Features

* add explicit raw Temporal constructors ([01291e6](https://github.com/NaturalDevCR/atemporal/commit/01291e669cdd52cd53d12c594bb1aeefa704f86e))
* require Node 22 or newer ([b194e6d](https://github.com/NaturalDevCR/atemporal/commit/b194e6dded392273e0bc58ab990e9444df311773))

## [1.5.0](https://github.com/NaturalDevCR/atemporal/compare/v1.4.3...v1.5.0) (2026-07-22)


### Features

* add strict parsing and operational LLM guides ([8f2e90c](https://github.com/NaturalDevCR/atemporal/commit/8f2e90c451ea3d44b41f21faa9e320aedff98cc1))
* add strict parsing with DST policy ([f1f5771](https://github.com/NaturalDevCR/atemporal/commit/f1f577194b7b76cf72afee92040a5011880bec4f))
* declare strict parsing and diagnostics API ([198b27d](https://github.com/NaturalDevCR/atemporal/commit/198b27d6c7c4c9911e4ff148650fe181c5adb827))
* expose snapshot diagnostics API ([dd11db3](https://github.com/NaturalDevCR/atemporal/commit/dd11db3f215a820c7f1967052f0834d1f7ea484a))
* inspect applied third-party extensions ([0e18bc1](https://github.com/NaturalDevCR/atemporal/commit/0e18bc18e1455acd64140ce939d7d10c48f7ffe9))

## [1.4.3](https://github.com/NaturalDevCR/atemporal/compare/v1.4.2...v1.4.3) (2026-07-15)

### Bug Fixes

* **core:** preserve explicit `null` errors on the validated-wrapper fast path
* **plugins:** use explicit official-plugin metadata for direct extensions and lazy loading
* **package:** validate the packed tarball, CJS and ESM declarations, and public plugin exports

### Documentation

* clarify the Day.js-inspired compatibility contract and its semantic differences

### Build System

* enforce coverage, package-size, canonical bundle, integration, and release-artifact contracts

## [1.4.2](https://github.com/NaturalDevCR/atemporal/compare/v1.4.1...v1.4.2) (2026-06-04)


### Bug Fixes

* **package:** install Temporal polyfill as a direct runtime dependency for pnpm consumers

## [1.4.1](https://github.com/NaturalDevCR/atemporal/compare/v1.4.0...v1.4.1) (2026-06-04)


### Bug Fixes

* **ci:** stabilize workflows and docs ([15aa796](https://github.com/NaturalDevCR/atemporal/commit/15aa7968fcc56e1ec6bf350b5980c1795175a716))

## [1.4.0](https://github.com/NaturalDevCR/atemporal/compare/v1.3.7...v1.4.0) (2026-06-03)


### Features

* **api:** add `atemporal.try()`, `atemporal.iso()`, `atemporal.validate()` ergonomic static helpers ([Sprint 1.1](#))
* **errors:** publish the full `ATEMPORAL_*` error-code catalog in `src/errors.ts` JSDoc; codes are now a documented public contract
* **formatting:** expose `atemporal.presets.list()` and `atemporal.presets.get(name)` as the programmatic preset API
* **strict-mode:** ship `atemporal.setStrictMode`, `isStrictMode`, `getStrictModeFlags`, `clearStrictWarnings` as the supported API (no longer internal)
* **llms.txt:** comprehensive LLM-friendly documentation bundle (5 500+ lines) with method index, cookbook, migration guides, threat model, and ADRs
* **supply-chain:** mutation testing (Stryker), SBOM (SPDX + CycloneDX), signed releases with `--provenance` (SLSA OIDC), Codecov coverage trend, Dependabot auto-updates, license allow-list, performance regression gate, doc link checker, secret scanning (gitleaks), dependency CVE gate (npm audit --audit-level=high + OSV-Scanner)


### Bug Fixes

* **parsing:** harden parse strategies against malformed inputs (firebase, string, fallback, temporal-instant, temporal-plain-date, temporal-plain-datetime, temporal-wrapper, temporal-zoned)
* **caching:** invalidate the diff cache when the diff function's unit normalizer changes
* **bench:** import the published `dist/index.mjs` instead of the source tree, so the benchmark measures what we ship


### Documentation

* complete and reorganise the cookbook (audit logs, business hours, REST validation, Prisma, Drizzle, RSC, Cloudflare Workers, structured logging, microservice timezones, i18n)
* complete migration guides (Day.js, Luxon, moment.js, raw Temporal)
* add ADR 0007 — supply chain hardening
* threat model rewritten as a public-facing document in `docs/security/threat-model.md`


### [1.3.7](https://github.com/NaturalDevCR/atemporal/compare/v1.3.6...v1.3.7) (2026-05-07)


### Bug Fixes

* security hardening and code quality improvements across the library ([74978bb](https://github.com/NaturalDevCR/atemporal/commit/74978bbf025c66f14a885b366142bd06fefef879))

### [1.3.6](https://github.com/NaturalDevCR/atemporal/compare/v1.3.5...v1.3.6) (2026-04-07)

### [1.3.5](https://github.com/NaturalDevCR/atemporal/compare/v1.3.0...v1.3.5) (2026-04-07)


### Bug Fixes

* **diff:** normalize ZonedDateTime to polyfill before calling since() ([f8ea619](https://github.com/NaturalDevCR/atemporal/commit/f8ea61988196bd4b32a06fa21f90aa910504ea54))
* **temporal-api:** correct type exports for DTS compatibility ([4d44a98](https://github.com/NaturalDevCR/atemporal/commit/4d44a981e149932f573171110d96d01155b4e968))

## [1.3.0](https://github.com/NaturalDevCR/atemporal/compare/v1.1.1...v1.3.0) (2026-04-04)


### Features

* v1.2.0 - code quality, deterministic profiler, plugin system improvements ([4081e01](https://github.com/NaturalDevCR/atemporal/commit/4081e011b73dae460b35e1df0ef92445cc14584d)), closes [#1](https://github.com/NaturalDevCR/atemporal/issues/1) [#2](https://github.com/NaturalDevCR/atemporal/issues/2) [#3](https://github.com/NaturalDevCR/atemporal/issues/3) [#7](https://github.com/NaturalDevCR/atemporal/issues/7) [#8](https://github.com/NaturalDevCR/atemporal/issues/8) [#9](https://github.com/NaturalDevCR/atemporal/issues/9) [#4](https://github.com/NaturalDevCR/atemporal/issues/4) [#6](https://github.com/NaturalDevCR/atemporal/issues/6)


### Bug Fixes

* **caching:** use unit normalization in diff calculations ([63ed48f](https://github.com/NaturalDevCR/atemporal/commit/63ed48f25438f42501226c705fe1155319825914))
* **diff:** normalize plural time units to singular in calculateDiff ([2bdb0d0](https://github.com/NaturalDevCR/atemporal/commit/2bdb0d00944277912c3ca2ddf8428d0743bc8784))

### [1.1.1](https://github.com/NaturalDevCR/atemporal/compare/v1.0.0...v1.1.1) (2026-02-18)


### Bug Fixes

* **docs:** add base path for GitHub Pages styling ([5ae1ee8](https://github.com/NaturalDevCR/atemporal/commit/5ae1ee84daf59a245a09272779e8bb3ae3a91f18))
* mock performance.now correctly in tests and enable manual workflow trigger ([eb20091](https://github.com/NaturalDevCR/atemporal/commit/eb200916cac313e96ee7b431c5fb2376e22211a4))
* **test:** use robust performance mocking for ZonedDateTime strategy ([dfedc79](https://github.com/NaturalDevCR/atemporal/commit/dfedc7967561cd417c6a756359fee8e4b39deef9))

## [1.0.0](https://github.com/NaturalDevCR/atemporal/compare/v0.4.0...v1.0.0) (2026-02-17)

## [0.3.0] - 2025-01-09

### Added
- **Enhanced Firebase/Firestore Timestamp Support**: Added support for both standard and underscore formats
  - Standard format: `{ seconds: number, nanoseconds: number }`
  - Underscore format: `{ _seconds: number, _nanoseconds: number }`
  - Automatic detection and parsing of both formats
  - Full backward compatibility with existing Firebase timestamp usage

### Changed
- Improved `FirebaseTimestampStrategy` to handle both timestamp formats seamlessly
- Enhanced type definitions to support `FirebaseTimestampLike` interface
- Updated validation logic to recognize both format variations
- Refined confidence scoring for Firebase timestamp parsing

### Technical Details
- Added `extractFirebaseTimestampValues()` utility function to normalize both formats
- Enhanced `isFirebaseTimestamp()` and `isFirebaseTimestampLike()` type guards
- Updated `hasFirebaseTimestampStructure()` to detect both format patterns
- Comprehensive test coverage for both timestamp formats

## [0.2.0] - 2024-01-XX

### Added
- Initial Firebase/Firestore timestamp support (standard format only)
- Plugin system with multiple formatting and utility plugins
- Comprehensive date manipulation and comparison methods
- Full TypeScript support with detailed type definitions

## [0.1.0] - 2024-01-XX

### Added
- Initial release with core temporal functionality
- Basic date parsing and formatting
- Immutable API design
- Temporal API integration
