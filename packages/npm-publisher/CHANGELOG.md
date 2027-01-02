# @build-once-spa/npm-publisher

## 0.3.6

### Patch Changes

- 26e14e3: Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
- 5b7596e: Wire `@build-once-spa/contracts` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) via narrow subpath imports across `deploy-cli`, `k8s-paas`, `npm-publisher`, and `create-app`.
- 6204577: Convert unbacked union types and implicit branch ladders in create-app, deploy-cli, and npm-publisher to one-way SSOT frozen domain objects (`RFC-001 §6.7.9`).
- Updated dependencies [0bb886f]
  - @build-once-spa/contracts@0.10.0

## 0.3.5

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0

## 0.3.4

### Patch Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
- Updated dependencies [55574ce]
  - @build-once-spa/contracts@0.8.0

## 0.3.3

### Patch Changes

- cebac0b: Add `regex-discipline` lint guard (stateful `/g`/`/y` `.test()`/`.exec()` hazard check and cross-file repeated non-trivial regex detector), add `*_LABEL_KEYS = [...] as const` copy-key tuple detection under `no-inline-ui-copy`, and fix stateful `/g` `.exec()` loops in `runtimeEngineClassifier` and `exportMapLint`.
- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/contracts@0.7.0

## 0.3.2

### Patch Changes

- 422960a: Lift CLI response/error codes, subcommands, provenance modes, registry access, publish plan actions, result statuses, and consumer sync modes into frozen L0 enum objects with derived union types and runtime `is*` guards.

## 0.3.1

### Patch Changes

- c9c4f52: Co-locate governance (`rfc-001-audit`, `strict-ts-migration`) and publisher (`npm-package-publish`) Agent Skills with `skills/manifest.json` and `package.json#agentskills` metadata, and support `{ skills: [{ name, path }] }` discovery in `SkillRegistry`.

## 0.3.0

### Minor Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- 479b1e2: Enforce `no-undeclared-barrel-file` + internal barrel cleanup (`#453`), `topoAnalyzer` + `layerClassifier` + `architectureGate` + `ratchet` + `changedLinesTypeGate` (`#401`, `#404`, `#386`, `#387`), explicit package boundaries + `npm pack --dry-run` tarball hygiene + `@openclient/source` publish stripping (`#455`, `#419`, `#157`), and `context init`/`sync` `--scaffold` guard + single-source RFC pin consistency (`#61`, `#142`).

## 0.1.5

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.

## 0.1.4

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.

## 0.1.3

### Patch Changes

- b055f41: ### What Changed & Why
  
  - **Problem:** In `bin/cli.mjs` across `@build-once-spa/governance`, `@build-once-spa/deploy-cli`, and `@build-once-spa/npm-publisher`, setting `process.exitCode = 1` lived inside the `else if (!response.ok)` branch after `if (typeof response.rawText === 'string')`. As a result, any failing command returning `rawText` (including `--compact` and `--format markdown` failures) exited with status `0` unless an explicit `response.exitCode` was set.
  - **Fix:** Decoupled exit-code evaluation from stdout/stderr formatting (matching `@build-once-spa/agentic`) so explicit numeric `response.exitCode` takes precedence and any `!response.ok` result always exits with code `1`.
  - **Verification:** Added a subprocess CLI regression test verifying that failing `--compact` commands return exit status `1` while passing `--compact` commands return exit status `0`.

## 0.1.2

### Patch Changes

- 64c379f: ### What Changed & Why It Matters
  
  Hardens `executePublishPlan` against npm registry CDN read-after-write lag when back-to-back PRs trigger topological publishing: if `npm publish` returns `E403 You cannot publish over the previously published versions` (or `EPUBLISHCONFLICT`) because the version was just published moments earlier, `@build-once-spa/npm-publisher` now records it as an idempotent `skipped` entry and continues publishing remaining packages in topological order instead of aborting.
