# Shared Engineering & Agent Baseline

Repo-agnostic baseline (`engineering-rfcs` normative). Modules hold detail.

## Code & contracts
- **Strict typed (`MUST`):** no `any`, `@ts-*`, unsafe casts (`RFC-001-TS-NO-ANY`, `RFC-001-STRONGLY-TYPED-FIRST`).
- **Bounded (`SHOULD`/`MUST`):** `<=150`/`<=250` LOC; JSDoc, guards, lossless (`RFC-001-MODULARITY-CEILING`).
- **Contracts (`MUST`/`SHOULD`):** config/defaults/precedence/flags/exits (`RFC-001-EXPLICIT-DATA-CONTRACTS`).
- **Fail fast (`MUST`):** no empty `catch`, controller `process.env`, auto-mutating coverage (`RFC-004-NO-PLACEHOLDER-STUBS`).

## Verification & delivery
- **Evidence (`MUST`):** verify post-edit; clean-room tests (`RFC-004-AI-ACCOUNTABILITY-AND-VERIFICATION`).
- **Delivery (`MUST`):** stage DAGs; post-merge audit; live origins (`RFC-001-WORKFLOW-STAGE-DAG`, `RFC-001-POST-DEPLOY-REGRESSION`).
- **Fan-out (`SHOULD`):** trace root causes upstream; sequence consumers (`RFC-004-SHARED-DEPENDENCY-FANOUT`).
- **Parallel (`SHOULD`):** batch independent calls/checks; serialize shared state or Zone 1 (`RFC-006-PARALLEL-INDEPENDENT-EXECUTION`).

## Safety, gates & checkpoints
- **Privacy (`MUST`):** no secrets, PII/legal, prior-employer code, `.env`, user paths (`RFC-004-PRIVACY-AND-NO-FABRICATION`).
- **Plan/Zone 1 (`MUST`):** ticket + `Closes` before PR; **ALL multi-step tasks & edits (incl. non-repo/desktop)** → plan + question → END TURN (zero-tool Q&A exempt); assign at start; fresh Zone 1 consent; stop at Zone 2 (`RFC-001-TICKET-FIRST-MANDATORY`, `RFC-004-PLAN-TICKET-GATE`, `RFC-004-EXPLICIT-ZONE1-CONSENT`).
- **Checkpoints (`MUST`, `CORE-CHECKPOINT-GATE`):** ANY tool-using turn (incl. read-only investigation, audits, ticket drafting; ONLY zero-tool answers exempt; 1 block/parallel batch) emits `**Running:**` (exact command/script path), `**Why:**` (approach/reasoning), `**Next:**` before acting; milestones emit `---`-delimited `Checkpoint #` (+`**Result/evidence:**` per-command outputs); flush-left links; merge queues (`RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY`, `RFC-004-CHECKPOINT-GATE`). Pre-send: tool call? YES→emit triplet (ex: `**Running:** Read X / **Why:** Check Y / **Next:** Edit Z`); NO→exempt.
- **Docs/L0 (`SHOULD`/`MUST`):** bounded docs/PRs, `<=16,384` B L0, single-source adapters (`RFC-006-CONTEXT-BUDGET`, `RFC-006-SINGLE-SOURCE-ADAPTERS`).
