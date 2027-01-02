---
"@build-once-spa/governance": patch
---

Fail closed in `resolveLiveManifestForSync`, `syncContext`, and `checkContext` when offline fallback resolves a stale manifest version (unless `allowOfflineFallback: true` is explicitly passed), and verify every active `RFC-*` rule from a live/local manifest exists in the compiled/merged rule registry.
