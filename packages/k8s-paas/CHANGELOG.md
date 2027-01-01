# @build-once-spa/k8s-paas

## 0.3.1

### Patch Changes

- 5cbc3ee: Phase-2 L0 lift: narrow `Record<string, ...>` hotspots in `types.ts` and `overlayMerge.ts` and lift remaining canary, GitOps, SSA, reaper, and validation discriminants into frozen enums with `is*` runtime guards.

## 0.3.0

### Minor Changes

- e218726: Lift `WorkloadErrorCode` string literals into frozen `WORKLOAD_ERROR_CODE` enum and `isWorkloadErrorCode` guard (Phase 1 L0 leaf lift).

## 0.2.0

### Minor Changes

- b156d37: Add Argo CD / Flux v2 GitOps bundle emitter (`emitGitOpsBundle`), Gateway API `HTTPRoute` canary weight-shift planner (`planCanaryWeightShift`), co-located unit tests, and GitOps/canary architectural documentation.
