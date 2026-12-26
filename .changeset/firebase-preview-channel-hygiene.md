---
"@build-once-spa/deploy-cli": minor
"@build-once-spa/governance": patch
---

Add `listPreviewChannels` and quota-aware `ensurePreviewChannel` (bounded eviction of oldest closed-PR `pr-*` channels on `429 RESOURCE_EXHAUSTED`, never evicting open PRs when known or `live`), wire channel-ensure-before-upload into the reusable Firebase Hosting workflow, and add merge-triggered warning-only preview cleanup for Firebase Hosting and S3/CloudFront workflows so cleanup failures emit `::warning::` without blocking ticket completion.

Require merge queues in the handoff template and governance docs to include package release/publish PRs (for example `chore(release): version packages` / `changeset-release/main`) as publish approval gates with post-publish verification.
