# @build-once-spa/client-router

## 0.3.3

### Patch Changes

- 26e14e3: Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
- 538dc2e: Convert finite string-literal unions in leaf and runtime packages to frozen One-Way SSOT domain objects (`RFC-001 §6.7.9` Pass 2).
- Updated dependencies [538dc2e]
  - @build-once-spa/runtime-base-path@0.3.2

## 0.3.2

### Patch Changes

- Updated dependencies [fbc70e8]
  - @build-once-spa/runtime-base-path@0.3.1

## 0.3.1

### Patch Changes

- Updated dependencies [812d7b5]
  - @build-once-spa/runtime-base-path@0.3.0

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [482d723]
  - @build-once-spa/runtime-base-path@0.2.1

## 0.2.0

### Minor Changes

- 963d667: Add `createLazyLoader` with in-flight deduplication, failure retry clearing, and cache reset for lazy route/component loading across SPAs.

### Patch Changes

- Updated dependencies [8207184]
- Updated dependencies [963d667]
  - @build-once-spa/runtime-base-path@0.2.0

## 0.1.1

### Patch Changes

- 4fcf654: ### What Changed & Why It Matters
  
  Introduces `@build-once-spa/client-router@0.1.0` as the shared strict-TypeScript browser navigation contract (configurable `createClientRouter`, `matchRoutePattern`, `parseQuery`, query serialization/update, and SSR-safe `replaceQueryParams`/`syncQueryParam`) built on `@build-once-spa/runtime-base-path`.
  
  - **Platform demos + shared (`clinical-portal`, `mission-console`, `pnl-explorer`, `bio-imaging`, `heroLens`)**: migrated off hand-rolled base-path/location/history helpers to the shared router and query sync helpers while preserving demo URL shapes, hash enclave routes, institutional mount prefixes, and visible proof sections.
  - **Refs:** `build-once-spa/Build-Once-SPA-Platform#361`.
