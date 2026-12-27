---
"@build-once-spa/governance": minor
"@build-once-spa/deploy-cli": minor
---

**What Changed & Why It Matters:** Added cross-org/repo ProjectV2 board auto-upsert (`board-upsert`), configurable ticket-creation field + ProjectV2 membership floor (`ticket-create-validate`), consolidated deterministic publish-safety audit (`audit-publish-safety`) and validator inventory in `@build-once-spa/governance`, and reusable RFC-005 box-containment DOM probe + live-origin `version.json` SHA/HTML freshness verifier in `@build-once-spa/deploy-cli`.

- Resolves `build-once-spa/Build-Once-SPA-Platform#425`, `#249`, `#222`.
