---
description: Ticket-first flow, human gates, visible work logs, merge queues, handoffs, and workstation hygiene
---
# Collaboration & Work Log

<!-- rule:RFC-001-TICKET-FIRST-MANDATORY -->
<!-- rule:RFC-004-PLAN-TICKET-GATE -->
<!-- rule:RFC-004-EXPLICIT-ZONE1-CONSENT -->
## Tickets & human gates

- Create or claim the atomic issue in the repository where code changes live before opening a PR; link contributor PRs with `Closes owner/repo#N`.
- For ALL multi-step tasks and file creation/edits (including ad-hoc desktop/non-repo tasks and unassigned repo tickets; trivial single-question Q&A exempt), share a concise numbered plan + approval question and end the turn before execution. Leave backlog tickets unassigned during planning and assign the owner only when repo implementation starts.
- Treat irreversible Zone 1 actions (merges, publishes, tags, installs) as requiring fresh, single-use, target-specific user approval after reporting target and verification; never infer approval from "finish", plan approval, or green CI. Stop at the Zone 2 handoff boundary instead of merging in the same run.
- Respect repository workflow DAG and branch-protection gates; do not self-apply ticket, effort, or visual-evidence exemptions (`RFC-001-TICKET-FIRST-MANDATORY`, `RFC-005-PR-VISUAL-EVIDENCE`).

<!-- rule:RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES -->
## Explicit instructions & merge queues

- Print a concise ordered pre-execution step summary before the first action after planning; update it when the plan materially changes.
- For multi-target or dependency-ordered fan-outs, persist an ordered merge queue: exact linked targets, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder. Independence alone does not exempt batches sharing files, tickets, or approvals.
- Keep queue entries plan-only unless approved; refresh live PR/check state before each irreversible action.

<!-- rule:RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY -->
<!-- rule:RFC-004-CLICKABLE-REFERENCE-HYGIENE -->
<!-- rule:RFC-006-HANDOFF-LEDGER -->
## Visible progress & handoffs

- Emit `**Running:**` (exact command or clickable script path), `**Why:**` (brief approach/reasoning before acting), and `**Next:**` summaries before tool calls, and report milestones as `Checkpoint # - title` with `**Result/evidence:**` reporting per-command observed outputs, separated by `---` delimiters (`MUST` for collapsed TUI harness parity); never fabricate progress.
- Link every concrete reference on first occurrence (issues, PRs, files, RFC sections, commits, URLs) with clickable links; keep URLs/commands flush-left and never embed secrets.
- Keep session state in an L4 handoff ledger outside the always-loaded core; refresh it at model switch, compaction, handback, session end, and `<= 24h` during active waves, declaring one writer per working tree (`RFC-006-COLLAB-CLAIMS`).

<!-- rule:RFC-004-CHECKPOINT-GATE -->
## Pre-tool checkpoint gate (`CORE-CHECKPOINT-GATE`)

- **Scope (`MUST`):** Applies to every turn that issues `>= 1` tool call, explicitly including read-only investigation, repository audits, and ticket drafting. **Only zero-tool answers are exempt.**
- **Parallel batch rule:** Emit **one** `**Running:**` / `**Why:**` / `**Next:**` block before dispatching a parallel batch of tool calls; do not repeat it per call inside the same batch.
- **Binary pre-send check:** Does this turn invoke any tool?
  - **YES** → emit `**Running:**` / `**Why:**` / `**Next:**` before calling tools.
  - **NO** (zero tools called) → exempt.
- **Example:**

```markdown
**Running:** Reading router config and hook specs in parallel
**Why:** Confirm entrypoint contracts before designing edits
**Next:** Draft the modular implementation plan
```

<!-- rule:RFC-004-WORKSTATION-TEARDOWN-HYGIENE -->
## Workstation hygiene

- Keep local agent profiles minimal, daemons bounded, and one interactive writer active per working tree; keep durable status/teardown contracts outside temporary directories.
- Re-verify and install local workstation artifacts only with explicit approval, then report installed-state parity or pending status.
