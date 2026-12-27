---
"@build-once-spa/governance": patch
---

Isolate metadata-only PR events (`edited`, `labeled`, `unlabeled`) into `meta-pr-{N}` concurrency and skip `build-and-verify` + `deploy-firebase` so `sync-preview` PR body edits never cancel in-flight delivery runs.
