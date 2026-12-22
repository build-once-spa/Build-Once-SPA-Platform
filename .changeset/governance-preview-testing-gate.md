---
"@build-once-spa/governance": patch
---

### What Changed & Why

Enforces the RFC-001 Section 10.4 deployed-preview sign-off invariant on client-side changesets so PRs touching browser/UI/SPA source files cannot merge with local-only `npm test` instructions or unreplaced preview placeholders:

- **Diff-Scoped Client Preview Testing Gate (`changesetPolicy.previewTesting`):** Validates that `## Testing Instructions` includes a live deployed sandbox/ephemeral preview `https://` URL (rejecting `localhost`, `github.com`/`gist.githubusercontent.com`, and unreplaced `<...>` placeholders) plus concrete **Happy Paths** and **Sad Paths / Edge Cases** steps. Enabled in `'error'` mode for `'spa-app'`, `'warn'` mode in bare defaults, and disabled for `'backend-service'` / `'docs-only'` presets.
- **Automated Preview Sync (`build-once-gov sync-preview` & `syncChangesetPreview`):** Upserts the idempotent `<!-- build-once-spa-preview-comment -->` sticky preview comment (with optional subpath links) and idempotently backfills `**Deployed Ephemeral Preview URL:**` inside `## Testing Instructions` across GitHub PRs and GitLab MRs.
- **Live Diff-Scoped CI Gate:** Updated `handleCheckPr` and reusable PR merge-gate workflows to pass `--provider github-pr --repo --pr` so CI evaluates real `changedFiles` and live PR descriptions.
