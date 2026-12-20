---
'@build-once-spa/governance': patch
---

RFC-005 spec validator now accepts `SPEC-LAY-*` (layout) and `SPEC-MED-*` (media) ids, and accepts `business-logic` as a deprecated alias of `business` (sunset at 0.2.0). `rfc-score` pattern rules honor a line-scoped `// rfc-allow <RULE-ID>: <reason>` suppression (next line only; empty reason never suppresses).
