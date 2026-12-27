---
"@build-once-spa/governance": patch
---

Drop `edited`, `labeled`, and `unlabeled` from `buildOnceDelivery` `on.pull_request.types` so `sync-preview` PR body edits never spawn a skipped `build-and-verify` run that shadows required GitHub Ruleset status checks.
