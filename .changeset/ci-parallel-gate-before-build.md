---
"@build-once-spa/governance": minor
---

Decouple `reusable-pr-merge-gate.yml` into parallel `static-checks` and `unit-tests` jobs gating `build`, add `post-build-command` scaffold support, and gate `shared-build` in `build-once-delivery.yml` on parallel `typecheck-and-lint` and `coverage-and-integration-gate`.
