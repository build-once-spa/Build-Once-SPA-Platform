# Shared Engineering & Agent Baseline

Repo-agnostic baseline layered beneath local repo/personal overlays. Normative text stays in the pinned `engineering-rfcs` manifest and consuming rules; load indexed modules for detail.

## Code & contracts
- **Strict typed-first (`MUST`):** no explicit `any`, `@ts-*` suppressions, or unsafe double casts; typed scripts/automation (`RFC-001-TS-NO-ANY`).
- **Cohesive modules (`SHOULD`/`MUST`):** non-test source `<=150` LOC soft / `<=250` hard; JSDoc contracts, guard-first readability, lossless splits (`RFC-001-MODULARITY-CEILING`, `RFC-001-SEMANTIC-READABILITY`).
- **Explicit contracts (`MUST`/`SHOULD`):** document config schema/defaults/merge/precedence/flags/exits; additive evolution with sunset shims (`RFC-001-EXPLICIT-DATA-CONTRACTS`).
- **No silent failure or stubs (`MUST`):** no empty `catch`, controller `process.env`, auto-mutating coverage thresholds, or placeholder stubs (`RFC-004-NO-PLACEHOLDER-STUBS`).

## Verification & delivery
- **Evidence first (`MUST`):** run checks/tests after the final edit before claiming green; behavioral tests + coverage gates (`RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION`).
- **Fail-closed delivery (`MUST`):** explicit workflow stages; audit every exact-SHA post-merge run; verify live origins after deploy (`RFC-001-WORKFLOW-STAGE-DAG`, `RFC-001-POST-DEPLOY-REGRESSION`).
- **Upstream fan-out (`SHOULD`):** fix shared root causes upstream and roll out consumers topologically (`RFC-004-SHARED-DEPENDENCY-FANOUT`).

## Safety & collaboration
- **Privacy/security (`MUST`):** no secrets, tokens, personal/contractual records, former-employer code, tracked `.env`, or workstation paths; validate external claims (`RFC-004-PRIVACY-AND-NO-FABRICATION`).
- **Human gates/tickets (`MUST`):** atomic ticket + `Closes` before PR; unassigned ticket → plan + approval question → END TURN; assign at work start; fresh target-specific consent for Zone 1 actions; stop at Zone 2; respect sandbox/protected settings (`RFC-001-TICKET-FIRST-MANDATORY`, `RFC-004-EXPLICIT-ZONE1-CONSENT`).
- **Work log/docs (`SHOULD`):** pre-execution summaries, `Running/Why/Result/Next` checkpoints, clickable refs, ordered queues; plain docs, bounded docs/PRs, `<=16,384` B core, single-source adapters (`RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES`, `RFC-006-CONTEXT-BUDGET`, `RFC-006-SINGLE-SOURCE-ADAPTERS`).
