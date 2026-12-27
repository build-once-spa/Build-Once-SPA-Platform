---
"@build-once-spa/governance": minor
---

Add `repo sync` workflow scaffolds for `rfc-compliance.yml`, `publish-packages.yml` (`reusable-npm-publish.yml`), and unified single-DAG Build-Once SPA delivery (`build-and-verify` once -> parallel Firebase Hosting & GitHub Pages artifact deploy -> `pr-policy-gate`), plus `parallel-check-scripts`, `parallel-test-scripts`, and artifact upload options on `mergeGate`.
