# @build-once-spa/react

## 0.1.7

### Patch Changes

- Updated dependencies [538dc2e]
  - @build-once-spa/runtime-base-path@0.3.2

## 0.1.6

### Patch Changes

- Updated dependencies [fbc70e8]
  - @build-once-spa/runtime-base-path@0.3.1

## 0.1.5

### Patch Changes

- Updated dependencies [812d7b5]
  - @build-once-spa/runtime-base-path@0.3.0

## 0.1.4

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [482d723]
  - @build-once-spa/runtime-base-path@0.2.1

## 0.1.3

### Patch Changes

- Updated dependencies [8207184]
- Updated dependencies [963d667]
  - @build-once-spa/runtime-base-path@0.2.0

## 0.1.2

### Patch Changes

- Updated dependencies [4d1c22d]
  - @build-once-spa/runtime-base-path@0.1.2

## 0.1.1

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
- Updated dependencies [8712555]
  - @build-once-spa/runtime-base-path@0.1.1
