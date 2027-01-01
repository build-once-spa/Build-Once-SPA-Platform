---
'@build-once-spa/governance': patch
---

Upgrade `checkChangesetPresence` to verify per-package `.changeset/*.md` frontmatter coverage for modified non-private publishable packages (`UNCOVERED_PUBLISHABLE_PACKAGE`) and support `No release: <reason>` PR-body opt-out.
