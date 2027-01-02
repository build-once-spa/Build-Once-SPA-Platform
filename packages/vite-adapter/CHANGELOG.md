# @build-once-spa/vite

## 0.2.6

### Patch Changes

- Updated dependencies [538dc2e]
  - @build-once-spa/runtime-base-path@0.3.2

## 0.2.5

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/runtime-base-path@0.3.1

## 0.2.4

### Patch Changes

- 1ac0c1b: Sync pinned RFC manifest to v2.87 and lift repeated string discriminants in Vite adapter and CDK SPA preview into frozen enums with derived union types and runtime type guards.

## 0.2.3

### Patch Changes

- Updated dependencies [812d7b5]
  - @build-once-spa/runtime-base-path@0.3.0

## 0.2.2

### Patch Changes

- f910f30: Add configurable 3-class `runtimeEngines` structural lint (`class-a-browser`, `class-b-node`, `class-c-private`) enforcing `engines.node` lower-bound LTS hygiene (`RFC-001-RUNTIME-ENGINE-HYGIENE`), banning pure-JS upper bounds (`RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND`), validating root `devEngines.runtime` against `.nvmrc`, and removing Node `engines` constraints from pure Class A browser/isomorphic packages (`@build-once-spa/vite`, `@build-once-spa/webpack`) (`#487`).

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [482d723]
  - @build-once-spa/runtime-base-path@0.2.1

## 0.2.0

### Minor Changes

- 8207184: **What Changed & Why It Matters:** Added zero-dependency, bundler-agnostic `transformAppShellHtml` (`'prerender'`, `'delayed'`, `'canvas-only'`) to `@build-once-spa/runtime-base-path`, integrated `appShell` + `modulepreload` extraction into `@build-once-spa/vite`, introduced initial `@build-once-spa/webpack@0.1.0` (`BuildOnceSpaWebpackPlugin` on `compilation.hooks.processAssets`), and migrated all four example Vite SPAs (`clinical-portal`, `mission-console`, `pnl-explorer`, `bio-imaging`) off duplicated inline boot-shell HTML/CSS.
  
  - Closes `#427`.

### Patch Changes

- Updated dependencies [8207184]
- Updated dependencies [963d667]
  - @build-once-spa/runtime-base-path@0.2.0

## 0.1.3

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.
- Updated dependencies [4d1c22d]
  - @build-once-spa/runtime-base-path@0.1.2

## 0.1.2

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
- Updated dependencies [8712555]
  - @build-once-spa/runtime-base-path@0.1.1
