---
"@build-once-spa/agentic": minor
---

### What Changed & Why It Matters

Implements `RFC-007 §2` Focused Context Profiles (`#65`) in `@build-once-spa/agentic`:

- Defines the 6 canonical task classes (`read-only-audit`, `docs-only`, `code-and-unit-test`, `ui-surface`, `cloud-iam-or-ci`, `release-or-incident`) with per-task-class `L2` module globs, `L3` environment loading toggles, and active byte ceilings (`DEFAULT_CONTEXT_PROFILES`).
- Adds `evaluateContextProfile`, `evaluateAllContextProfiles`, `resolveContextProfileSpec`, and `formatContextProfilesReport`, and wires `--profile <cls|all>` into `build-once-agentic context check --report` and `context sync --report` to report exact active bytes, estimated tokens (`bytes/4`), and token savings versus loading all modules.
