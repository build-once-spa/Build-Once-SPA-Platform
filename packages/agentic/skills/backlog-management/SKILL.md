---
name: backlog-management
description: >-
  Provider-agnostic backlog auditing, ProjectV2/board backfill planning,
  Priority Score reconciliation (ROI / Effort Points), Assign-at-Work-Start
  compliance, and title/body mismatch plus cross-repo duplicate detection.
  Use when triaging tickets, grooming backlogs, auditing board coverage, or
  reconciling priority metrics across GitHub Projects v2, Jira, or Linear.
compatibility:
  minNode: "22.18.0"
  requiredBins:
    - node
---

# Provider-Agnostic Backlog Management

## 1. When to Use This Skill

- Auditing open/closed issues for missing board membership, blank `ROI` / `Effort Points` / `Priority Score` fields, or `Assign-at-Work-Start` violations (`RFC-001 §10.4`).
- Computing and reconciling `Priority Score = round(ROI / Effort Points, 2)` across boards.
- Catching title/body domain mismatches (backfill drift) or duplicate open tickets across repositories before creating or grooming work items.

## 2. Canonical Priority & Governance Rules

- **Priority Score formula:** `Priority Score = round(ROI / Effort Points, 2)` where `ROI` is `1–10` and `Effort Points` is measured in mid-level engineer-days (`1 pt = 1 day`, strictly `> 0`).
- **Assign-at-Work-Start (`RFC-001 §10.4`):** Backlog items remain unassigned until implementation begins; active work items (`In Progress`, `In Review`) must have an explicit owner.
- **Dry-run default & approval gate:** Always run `--dry-run` first, review the deterministic JSON plan, and obtain explicit human confirmation before applying mutations (`--apply`).

## 3. Bundled Executable Scripts

All scripts accept `--input <snapshot.json>` (or stdin JSON array of normalized `BacklogIssueInput` records) and emit deterministic JSON:

```bash
# 1. Audit board membership, ROI/Effort/Priority Score, and Assign-at-Work-Start (--dry-run default)
node scripts/audit-backlog.ts --input backlog-snapshot.json --dry-run

# 2. Reconcile Priority Score = round(ROI / Effort Points, 2) and emit ranked order
node scripts/reconcile-priority.ts --input backlog-snapshot.json --dry-run

# 3. Detect title/body domain mismatches and cross-repo duplicate open tickets
node scripts/detect-drift.ts --input backlog-snapshot.json
```

## 4. Wiring to `@build-once-spa/governance` Tracker CLIs

For live tracker synchronization via `TaskTrackerAdapter` (GitHub Issues + Projects v2, Jira, or extensible providers):

1. **Upsert missing board cards (dry-run first):**
   `build-once-gov board-upsert --project-ids <ID,...> --states OPEN,CLOSED --dry-run`
2. **Reconcile computed Priority Score on boards:**
   `build-once-gov reconcile-priority-score --project-ids <ID,...> --dry-run`
3. **Audit ticket & delivery parity drift:**
   `build-once-gov audit-ticket-drift --repos <owner/repo,...>`
4. **Validate new tickets before creation:**
   `build-once-gov validate-ticket-creation --input ticket.json`
5. **Apply & verify readback:** Re-run without `--dry-run` only after human review, then verify `0` findings on readback.
