---
"@build-once-spa/governance": patch
---

Rewire bypassed SSOT constants (`HTTP_STATUS.OK`, `CLI_RESPONSE_TYPE.OK`, `INVARIANT_RATCHET_MODE`, `CLI_OUTPUT_FORMAT.JSON`, `GOV_CLI_FLAG`, `USER_AGENT`) and hoist high-frequency governance-local atomic constants (`GOV_ENV_VAR`, `CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG`) across `packages/governance`.
