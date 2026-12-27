# Shared Engineering & Agent Baseline

Repo-agnostic baseline beneath overlays; normative spec lives in pinned `engineering-rfcs`. Load modules for detail.

## Code & contracts
- **Strict typed (`MUST`):** no explicit `any`, `@ts-*`, or unsafe casts (`RFC-001-TS-NO-ANY`, `RFC-001-STRONGLY-TYPED-FIRST`).
- **Bounded modules (`SHOULD`/`MUST`):** source `<=150`/`<=250` LOC; JSDoc, guards, lossless splits (`RFC-001-MODULARITY-CEILING`).
- **Explicit contracts (`MUST`/`SHOULD`):** config/defaults/precedence/flags/exits; additive evolution (`RFC-001-EXPLICIT-DATA-CONTRACTS`).
- **Fail fast (`MUST`):** no empty `catch`, controller `process.env`, auto-mutating coverage, or stubs (`RFC-004-NO-PLACEHOLDER-STUBS`).

## Verification & delivery
- **Evidence first (`MUST`):** verify after final edit; clean-room regression tests for behavior rules (`RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION`).
- **Fail-closed delivery (`MUST`):** stage DAGs; audit post-merge runs; verify live origins (`RFC-001-WORKFLOW-STAGE-DAG`, `RFC-001-POST-DEPLOY-REGRESSION`).
- **Upstream fan-out (`SHOULD`):** fix shared root causes upstream; sequence consumers (`RFC-004-SHARED-DEPENDENCY-FANOUT`).
- **Parallel work (`SHOULD`):** batch independent reads/edits/checks; serialize shared state or Zone 1 (`RFC-006-PARALLEL-INDEPENDENT-EXECUTION`).

## Safety, gates & checkpoints
- **Privacy (`MUST`):** no secrets, tokens, personal/legal data, prior-employer code, `.env`, or workstation paths (`RFC-004-PRIVACY-AND-NO-FABRICATION`).
- **Plan & Zone 1 (`MUST`):** ticket + `Closes` before PR; **ALL multi-step tasks and file creation/edits (incl. non-repo/desktop)** → numbered plan + approval question → END TURN (trivial Q&A exempt); assign at start; fresh Zone 1 consent; stop at Zone 2 (`RFC-001-TICKET-FIRST-MANDATORY`, `RFC-004-PLAN-TICKET-GATE`, `RFC-004-EXPLICIT-ZONE1-CONSENT`).
- **Checkpoints (`MUST`):** `**Running:**`/`**Why:**`/`**Next:**` before material calls and `Checkpoint #` (`**Running:**`/`**Why:**`/`**Result/evidence:**`/`**Next:**`, `---` delimited) at milestones; flush-left links; merge queues (`RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY`, `RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES`).
- **Docs & adapters (`SHOULD`/`MUST`):** plain bounded docs/PRs, `<=16,384` B L0, single-source adapters + global module install (`RFC-006-CONTEXT-BUDGET`, `RFC-006-SINGLE-SOURCE-ADAPTERS`).
