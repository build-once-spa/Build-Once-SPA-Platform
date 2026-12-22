---
"@build-once-spa/governance": patch
---

## What Changed & Why It Matters

Following Post-Mortem `PM-004` (`3/9` auxiliary repositories drifting on `delete_branch_on_merge=false` and missing `Protect main` rulesets), this release adds the `audit-repo-hygiene` command and exported `auditRepoHygiene` helper to `@build-once-spa/governance`.

- Mechanically audits any comma-separated list of GitHub repositories for `delete_branch_on_merge === true` and an active default-branch `Protect main` ruleset (`current_user_can_bypass !== 'always'`), while gracefully recording `private-plan-hook-fallback` on GitHub Free private repositories (`HTTP 403`).
