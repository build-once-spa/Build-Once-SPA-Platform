# @build-once-spa/k8s-paas

## 0.3.6

### Patch Changes

- 26e14e3: Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
- 5b7596e: Wire `@build-once-spa/contracts` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) via narrow subpath imports across `deploy-cli`, `k8s-paas`, `npm-publisher`, and `create-app`.
- Updated dependencies [0bb886f]
  - @build-once-spa/contracts@0.10.0

## 0.3.5

### Patch Changes

- f099f2c: Format `packages/k8s-paas` and split `ttlReaper` and `validateSections` into cohesive helper modules with zero behavioral changes.

## 0.3.4

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0

## 0.3.3

### Patch Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
- Updated dependencies [55574ce]
  - @build-once-spa/contracts@0.8.0

## 0.3.2

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/contracts@0.7.0

## 0.3.1

### Patch Changes

- 5cbc3ee: Phase-2 L0 lift: narrow `Record<string, ...>` hotspots in `types.ts` and `overlayMerge.ts` and lift remaining canary, GitOps, SSA, reaper, and validation discriminants into frozen enums with `is*` runtime guards.

## 0.3.0

### Minor Changes

- e218726: Lift `WorkloadErrorCode` string literals into frozen `WORKLOAD_ERROR_CODE` enum and `isWorkloadErrorCode` guard (Phase 1 L0 leaf lift).

## 0.2.0

### Minor Changes

- b156d37: Add Argo CD / Flux v2 GitOps bundle emitter (`emitGitOpsBundle`), Gateway API `HTTPRoute` canary weight-shift planner (`planCanaryWeightShift`), co-located unit tests, and GitOps/canary architectural documentation.
