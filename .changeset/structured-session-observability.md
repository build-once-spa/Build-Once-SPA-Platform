---
"@build-once-spa/agentic": minor
---

### What Changed & Why It Matters

Implements `RFC-007 Chapter 02 §4` Structured Agent-Run Session Observability (`#64`) in `@build-once-spa/agentic`:

- Adds an append-only, gitignored JSONL session ledger (`appendSessionTelemetry`, `readSessionTelemetryLedger`, `resolveTelemetryLedgerPath` supporting `--ledger` > `AGENTIC_TELEMETRY_PATH` > `.ai/telemetry/sessions.jsonl`) and cost/footprint aggregator (`summarizeSessionTelemetry`).
- Enforces `RFC-007 §4.2` fail-closed zero-secret/zero-raw-prompt validation (`TelemetryValidationError`) blocking API tokens, PEM keys, email PII, newlines, and oversized snippets before persistence.
- Adds 3-line Markdown PR summary generation (`renderSessionPrSummary`) and the `build-once-agentic observe <record|summary|pr-summary>` CLI subcommands.
