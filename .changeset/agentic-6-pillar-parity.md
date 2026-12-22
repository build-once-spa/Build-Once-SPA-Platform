---
"@build-once-spa/agentic": minor
"@build-once-spa/governance": minor
"@build-once-spa/deploy-cli": minor
---

### What Changed & Why It Matters

Brings all six agentic control-plane pillars (`RFC-007`) to executable parity and enables seamless, privacy-safe adoption of alternative coding tools (`Freebuff`, `OpenCode`, `Claude Code`, `Codex CLI`, `Gemini CLI`, `Cursor`, `Copilot`, `Aider/Ollama`) while cutting agent token burn during verification loops:

- **`@build-once-spa/agentic`:** Added top-level `build-once-agentic handoff --to <tool>` (`#60`, `RFC-006 §2.4`) with `403 PRIVACY_EGRESS_BLOCKED` fail-closed protection and deterministic Turn-1 `CONTEXT_ECHO` verification; expanded `DEFAULT_AGENT_TARGETS` from 7 to 11 tools; added decomposed focused sub-module matching in `DEFAULT_CONTEXT_PROFILES`; added empirical quota/cost advisories (`--agy-remaining-pct`) to `observe summary`; added `--compact` single-line output across commands; aligned `AGENTIC_CLI_VERSION` to `0.3.0`.
- **`@build-once-spa/governance`:** Added delta-first `--compact` mode (`lint`, `rfc-score`, `check-changeset`, `check-pr`, `check-quality`, `coverage-gate`); added zero-dependency `<= 600`-token stdio JSON-RPC 2.0 MCP server via `build-once-gov mcp [--task-class <cls>]` (`#37`); enforced uniform `AGENTIC_KILL_SWITCH=1` (`409 Kill Switch Active`) across remote mutating commands (`ticket-delivery`, `sync-parent-issue`, `setup-app-secrets`, and MCP `ticket_delivery`).
- **`@build-once-spa/deploy-cli` & CI:** Added `--verify-url <origin>` post-rollback SHA verification (`422` fail-closed on mismatch) to `rollback` and wired it into `reusable-firebase-hosting-deploy.yml`.
- **Agent-Native Discovery (`#36`):** Added root `llms.txt` and truncation-proof `docs/agent-setup.md` (`End of setup file.`).
