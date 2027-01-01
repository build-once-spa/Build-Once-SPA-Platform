---
"@build-once-spa/app-boot": minor
---

Add reusable zero-dependency SPA boot primitives to `@build-once-spa/app-boot`:
- `BootDisposable` and `track()` auto-disposal helper on `BootStepHelpers` and `SpaBootHandle`
- Structural route indexing (`createRouteViewIndex`) and `preloadInitialRoute()`
- SSR-safe `resolveTargetDocument()` helper
- Preset passthrough (`SpaBootPassthroughOptions`, `pickBootPassthroughOptions`) and `composePrepareSteps()`
