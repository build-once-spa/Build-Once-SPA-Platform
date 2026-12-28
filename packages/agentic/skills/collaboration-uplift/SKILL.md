---
name: collaboration-uplift
description: >-
  Standardizes high-signal PR authorship, ticket-first scoping, visible
  checkpoints, explicit merge queues, and approval-gate discipline for
  multi-repo engineering workflows. Use when preparing PRs, handoffs, or
  collaborative review queues.
---

# Engineering Collaboration & Review Uplift

## 1. Ticket-First & Atomic PR Discipline

1. **One ticket, one cohesive PR:** Link an open issue (`Closes #<N>`) before opening a PR; split unrelated refactors into separate issues/PRs.
2. **Keep diffs reviewable:** Aim for cohesive changesets (`<= 400` LOC target, `<= 1,000` LOC ceiling); separate mechanical moves/formatting from behavioral logic.
3. **Visible checkpoints:** Record `Running`, `Why`, `Result/evidence`, and `Next` at major milestones so reviewers can audit progress without re-reading raw logs.

## 2. Merge Queues & Human Approval Boundaries

- **Ordered merge queues:** For cross-repo or dependency-ordered rollouts, publish a numbered queue showing target PRs, dependency rationale, prerequisites, and post-merge verification.
- **Explicit Zone 1 consent:** Treat merges to `main`, releases/tags, package publishing, live deploys, and repo settings mutations as gated actions requiring fresh, target-specific human approval.
- **Structured handoff:** Summarize exact changed files, commands executed with pass/fail counts, open blockers, and next gated action before ending a session.
