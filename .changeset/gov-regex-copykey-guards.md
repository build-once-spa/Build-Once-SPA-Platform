---
"@build-once-spa/governance": minor
"@build-once-spa/npm-publisher": patch
---

Add `regex-discipline` lint guard (stateful `/g`/`/y` `.test()`/`.exec()` hazard check and cross-file repeated non-trivial regex detector), add `*_LABEL_KEYS = [...] as const` copy-key tuple detection under `no-inline-ui-copy`, and fix stateful `/g` `.exec()` loops in `runtimeEngineClassifier` and `exportMapLint`.
