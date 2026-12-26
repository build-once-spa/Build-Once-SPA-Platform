---
"@build-once-spa/governance": minor
---

Fix delivery parity and FSM advancement for tickets closed by merged cross-repo PRs: `ticket-delivery --event pr-merged --resolve-closing-prs` resolves `closedByPullRequestsReferences` and applies the normal `pr-merged` transition (skipping not-planned/unmerged/no-active-label cases); `reconcile-ticket-status` repairs stale active labels/board status to `delivery:live-verified`/`Live Verified` and keeps closed issues closed when referenced by a merged PR, while still reopening closed active-label issues with no merged PR and adding an explanatory comment.
