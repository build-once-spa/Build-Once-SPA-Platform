---
"@build-once-spa/governance": minor
---

Extend `granularImports` `no-wildcard-reexport` to ban all wildcard `export *` and `export type *` re-exports (both external and local `./`, `../`, `#` specifiers via `checkNoLocalWildcardReexport`, default `true`).
