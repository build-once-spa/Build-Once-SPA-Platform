---
"@build-once-spa/deploy-cli": minor
---

### What Changed & Why It Matters

- **Automated origin rollback & unmerged revert PR (`#63`):** Added `isAgenticKillSwitchActive`, `resolveLastLiveVerifiedSha`, and `openAutoRevertPullRequest` to `@build-once-spa/deploy-cli` so post-deploy live verification failures can automatically restore the last `delivery:live-verified` release on Firebase Hosting (via REST `v1beta1`) and open an unmerged conflict-free `revert/sha-*` PR for human review — while halting immediately whenever `AGENTIC_KILL_SWITCH=1` is set and failing safe on HTTP `401`/`403`.
- **Verified GCP & Firebase Hosting Spark bootstrap runbook (`#68`):** Added `docs/gcp-firebase-spark-bootstrap-runbook.md` with a verified 7-screen Console walkthrough (Spark `$0` free baseline, 5 static sites, optional `$5` Cloud Billing budget alerts, 4 required APIs, keyless `firebase-deployer` SA, GitHub OIDC Workload Identity Federation, and GitHub Actions secrets).
