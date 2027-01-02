# @build-once-spa/runtime-base-path

## 0.3.2

### Patch Changes

- 538dc2e: Convert finite string-literal unions in leaf and runtime packages to frozen One-Way SSOT domain objects (`RFC-001 §6.7.9` Pass 2).

## 0.3.1

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).

## 0.3.0

### Minor Changes

- 812d7b5: Harden sub-path edge-case corpus (`cspNonce` injection, `manifest.webmanifest` with `crossorigin="use-credentials"`, nested `/pr-42/app/` and trailing-slash normalization) and add 5-minute Vite/React/Vue and GitHub Actions S3+CloudFront ephemeral preview recipes with verified package footprint benchmarks.

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- 8207184: **What Changed & Why It Matters:** Added zero-dependency, bundler-agnostic `transformAppShellHtml` (`'prerender'`, `'delayed'`, `'canvas-only'`) to `@build-once-spa/runtime-base-path`, integrated `appShell` + `modulepreload` extraction into `@build-once-spa/vite`, introduced initial `@build-once-spa/webpack@0.1.0` (`BuildOnceSpaWebpackPlugin` on `compilation.hooks.processAssets`), and migrated all four example Vite SPAs (`clinical-portal`, `mission-console`, `pnl-explorer`, `bio-imaging`) off duplicated inline boot-shell HTML/CSS.
  
  - Closes `#427`.
- 963d667: **What Changed & Why It Matters:** Added `DEFAULT_BOOT_SHELL_DELAY_MS` (`180`), `buildBootShellStyleCss`, `renderZeroFlashBootShell`, and shared `fetchVersionManifest` / `formatVersionSummary` utilities to `@build-once-spa/runtime-base-path` and updated all four example SPAs (`pnl-explorer`, `bio-imaging`, `clinical-portal`, `mission-console`) to eliminate the `0ms` boot text flash and deduplicate `version.json` provenance fetching.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#421`.

## 0.1.2

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.

## 0.1.1

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
