---
"@build-once-spa/governance": patch
---

Lazy-load the optional `typescript` peer dependency in `initQuickstart` only when `--brownfield` is used so `build-once-gov --help` and non-AST commands succeed without `typescript` installed.
