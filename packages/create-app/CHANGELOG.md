# @build-once-spa/create-app

## 0.2.4

### Patch Changes

- 26e14e3: Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
- 5b7596e: Wire `@build-once-spa/contracts` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) via narrow subpath imports across `deploy-cli`, `k8s-paas`, `npm-publisher`, and `create-app`.
- 6204577: Convert unbacked union types and implicit branch ladders in create-app, deploy-cli, and npm-publisher to one-way SSOT frozen domain objects (`RFC-001 §6.7.9`).
- Updated dependencies [0bb886f]
  - @build-once-spa/contracts@0.10.0

## 0.2.3

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0

## 0.2.2

### Patch Changes

- Updated dependencies [55574ce]
  - @build-once-spa/contracts@0.8.0

## 0.2.1

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/contracts@0.7.0

## 0.2.0

### Minor Changes

- c0e990d: Add `@build-once-spa/create-app` scaffolding CLI and deterministic template planner for thin React, Vue, and zero-dependency SPAs with living template artifact sync (`--sync-templates`, `--check-sync`).
