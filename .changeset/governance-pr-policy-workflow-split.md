---
'@build-once-spa/governance': minor
---

Split `pr-policy.yml` (`PR Policy`) out of `build-once-delivery.yml` and `pr-merge-gate.yml` scaffolds so PR metadata edits (`edited`, `labeled`, `unlabeled`) no longer trigger or cancel full CI/build/deploy workflows.
