---
"@build-once-spa/governance": minor
"@build-once-spa/agentic": patch
---

Add `aiContext.extends` base context pack composition: ordered base packs (`core.md`, `modules/`, environment facts) load beneath local sources with deterministic core concatenation, module/fact override precedence (local wins), duplicate/missing pack errors (`extends-missing`, `extends-duplicate`), composed budget/rule-anchor/digest handling, and `loadExtendedContextSources` export.
