---
"@build-once-spa/governance": patch
---

### What Changed & Why It Matters

Previously, post-merge terminal workflows (`reusable-static-deploy.yml`, `pages.yml`, and `publish-packages.yml`) required manually passing hardcoded `--issues` numbers—leaving merged issues stuck in `delivery:merged-pending-prod` even after live deployment and npm publish succeeded.

`@build-once-spa/governance` now ships `--from-commit <sha>` and `--pending-prod` auto-discovery on `build-once-gov ticket-delivery` (via `discoverDeliveryIssuesForGithub`), and wires terminal deploy/publish workflows to automatically advance linked issues to `delivery:live-verified` (with `--tier agentic`) or `delivery:verification-failed` on failure, exiting `0` cleanly on ticket-exempt commits.
