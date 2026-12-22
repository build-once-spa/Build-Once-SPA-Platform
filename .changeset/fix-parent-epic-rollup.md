---
"@build-once-spa/governance": patch
---

### What Changed & Why

Fixes parent Epic status drift where parent tickets remained stuck without `delivery:*` labels or in stale/unset GitHub Projects v2 columns when sub-issues progressed or completed:

- **Deterministic Parent Delivery Rollup Lattice (`computeParentDeliveryRollup`):** Derives a parent Epic's `delivery:*` label, open/closed state, and ProjectV2 board column (`Verification Failed` > `Remediating` > `Live Verified` [100% complete] > `Merged (Pending Prod)` > `In Progress` [any child active/closed] > `Backlog` [0 active/closed]) from its children's states and labels, and supports direct Epic invocation as well as child-issue invocation.
- **Automatic Child-to-Parent Cascade & Multi-Token ProjectV2 Sync:** `applyDeliveryTransitionToGithub` (`ticket-delivery`) automatically rolls up deduplicated parent Epics on every child transition (`pr-opened`, `pr-merged`, `verification-failed`, `fix-pr-opened`, `live-verified`), and `syncIssueProjectV2Status` preserves `fallbackToken` (`SYNC_TOKEN` / `GH_TOKEN`) alongside GitHub App tokens so both org boards and personal Master ProjectV2 boards stay synced while skipping no-op mutations.
- **Multi-Repo Reconciliation & Drift Audit:** Added `sync-parent-issue --repos <o/r,...> [--reconcile-boards]` (`reconcileRepositoryTicketsAndBoards`) and `EPIC_STATUS_MISMATCH` detection in `auditTicketDrift`.
