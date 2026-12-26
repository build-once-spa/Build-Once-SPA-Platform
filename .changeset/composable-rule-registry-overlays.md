---
"@build-once-spa/governance": minor
"@build-once-spa/agentic": minor
---

Add sanitized generic baseline rule registry inside `@build-once-spa/agentic/base-context/rules/registry.json` (`resolveAgenticBaseRulesRegistryPath`) and extend `aiContext.rules` with composable `extends` base registries and consumer-injectable `patches` (`add`, `override`, `disable`) across `context sync`, `check`, and `rule resolve` (`#297`).
