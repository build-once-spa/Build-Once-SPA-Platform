---
"@build-once-spa/governance": minor
---

Detect effectively UI-changing dependency bumps and optional shared-workflow surface globs in `visualEvidenceCheck` (`RFC-005 §2.6`, `PM-010`). Adds additive `visualEvidence.dependencyManifestGlobs`, `uiDependencyPatterns`, and `uiWorkflowGlobs` config fields with defaults covering `package.json`/lockfile bumps of `shared-browser-client-components` and `@openwebclient/*`, while keeping non-UI dependency PRs ceremony-free.
