---
'@build-once-spa/agentic': patch
'@build-once-spa/deploy-cli': patch
---

Hoist inline HTTP status literals to `HTTP_STATUS.*` from `@build-once-spa/contracts/http` and consolidate repeated CLI flag names into frozen domain enums across `agentic` CLI and `deploy-cli` controllers.
