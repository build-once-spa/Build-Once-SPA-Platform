---
"@build-once-spa/governance": minor
---

Add opt-in `runInstall`, `nodeVersionFile`, and `nodeVersion` support to `reusable-ticket-sync.yml` and `repoScaffolds.workflows.ticketSync`, defaulting `gov-cli` to lockfile-backed `npm exec --no -- build-once-gov` whenever `runInstall: true` on `mergeGate` or `ticketSync`.
