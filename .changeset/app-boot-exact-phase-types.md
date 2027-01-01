---
'@build-once-spa/app-boot': minor
---

Tighten `SpaBootPipelineOptions`, phase context types (`BootEnvContext`, `BootPrepareContext`, `BootServicesContext`, `BootMountContext`), and `SpaBootHandle` so prior phase outputs are exact non-optional values when defined, while keeping `BootDisposeContext` fields optional for early-phase throws.
