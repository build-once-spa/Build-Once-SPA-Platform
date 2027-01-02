# @build-once-spa/app-boot

## 0.4.1

### Patch Changes

- 538dc2e: Convert finite string-literal unions in leaf and runtime packages to frozen One-Way SSOT domain objects (`RFC-001 §6.7.9` Pass 2).

## 0.4.0

### Minor Changes

- 5696803: Add reusable zero-dependency SPA boot primitives to `@build-once-spa/app-boot`:
  - `BootDisposable` and `track()` auto-disposal helper on `BootStepHelpers` and `SpaBootHandle`
  - Structural route indexing (`createRouteViewIndex`) and `preloadInitialRoute()`
  - SSR-safe `resolveTargetDocument()` helper
  - Preset passthrough (`SpaBootPassthroughOptions`, `pickBootPassthroughOptions`) and `composePrepareSteps()`

## 0.3.0

### Minor Changes

- 42ff7dc: Tighten `SpaBootPipelineOptions`, phase context types (`BootEnvContext`, `BootPrepareContext`, `BootServicesContext`, `BootMountContext`), and `SpaBootHandle` so prior phase outputs are exact non-optional values when defined, while keeping `BootDisposeContext` fields optional for early-phase throws.
