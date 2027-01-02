---
"@build-once-spa/governance": patch
---

Couple `ContextBundleErrorCode`, `SOPH_ATTRIBUTION_ERROR_CODE`, `UiGateErrorCode`, and `WaiverValidationErrorCode` into frozen `Readonly<Record<ErrorCode, Descriptor>>` registries and wire their error constructors and builders.
