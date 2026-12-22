# @build-once-spa/agentic

## 0.2.0

### Minor Changes

- 2f82ed4: ### What Changed & Why It Matters
  
  Implements `RFC-007 §2` Focused Context Profiles (`#65`) in `@build-once-spa/agentic`:
  
  - Defines the 6 canonical task classes (`read-only-audit`, `docs-only`, `code-and-unit-test`, `ui-surface`, `cloud-iam-or-ci`, `release-or-incident`) with per-task-class `L2` module globs, `L3` environment loading toggles, and active byte ceilings (`DEFAULT_CONTEXT_PROFILES`).
  - Adds `evaluateContextProfile`, `evaluateAllContextProfiles`, `resolveContextProfileSpec`, and `formatContextProfilesReport`, and wires `--profile <cls|all>` into `build-once-agentic context check --report` and `context sync --report` to report exact active bytes, estimated tokens (`bytes/4`), and token savings versus loading all modules.

## 0.1.1

### Patch Changes

- 54a00fb: ### What Changed & Why It Matters
  
  Adds `resolveAgentTarget` and `build-once-agentic route` (`#61`) to `@build-once-spa/agentic` so developers and agent harnesses can deterministically route tasks across `C0`–`C3` cost classes and `F0`–`F3` operational freedom tiers without burning frontier quota on mechanical work or getting locked out by `429` windows.
  
  - Enforces `RFC-004 §3.2` privacy egress guards (blocking ad/training-funded free tiers on `private-repo` and restricting `restricted-local` to `C0_LOCAL_FREE`), `< 20%` / `429` failover across independent `C2` pools, `refusal-fallback` escalation to `F2`/`F3`, and granular per-repo/path/task-class/role policy overrides.
- Updated dependencies [2145954]
- Updated dependencies [ee8bfbc]
  - @build-once-spa/governance@0.1.10
