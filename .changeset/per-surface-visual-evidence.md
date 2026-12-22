---
"@build-once-spa/governance": patch
---

## What Changed & Why It Matters

Previously, `check-pr`'s `RFC-005 §2.6` visual evidence gate only checked for at least `2` hosted images across the entire Pull Request. In a multi-app monorepo (`PM-003`), a PR that modified 4 deployed websites could pass CI by attaching screenshots for only 1 site.

- Extended `VisualEvidencePolicyConfig` additively with optional `surfaces` (`id`, `label`, `endpoint`, `globs`) and `sharedUiGlobs` fan-out so changing shared UI files automatically requires Before & After screenshots for every downstream deployed surface (`2 × N` hosted images plus per-surface mentions).
- Added zero-config fallback detection when a PR modifies `>= 2` distinct `examples/<app>` or `apps/<app>` UI directories, while keeping single-surface repos 100% backwards compatible.
