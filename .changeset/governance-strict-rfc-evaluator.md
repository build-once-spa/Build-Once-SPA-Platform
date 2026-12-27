---
"@build-once-spa/governance": minor
---

Close RFC-001 AST lint bypasses (`selector-only-state`, `no-platform-leak`), add configurable `lint.strictHygiene` and `lint.structure` (modularity LOC, barrels, sibling shims, one-class-per-file, directory cohesion, strict `tsconfig.json`, co-located `__tests__/`), wire all new rules into `rfc-score`, add `rfcScore.allFiles` + `--all-files`, and expose mechanical vs semantic rule coverage totals in scorecards.
