# @build-once-spa/app-boot

## 0.3.0

### Minor Changes

- 42ff7dc: Tighten `SpaBootPipelineOptions`, phase context types (`BootEnvContext`, `BootPrepareContext`, `BootServicesContext`, `BootMountContext`), and `SpaBootHandle` so prior phase outputs are exact non-optional values when defined, while keeping `BootDisposeContext` fields optional for early-phase throws.
