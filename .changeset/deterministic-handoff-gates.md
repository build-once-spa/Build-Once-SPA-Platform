---
"@build-once-spa/governance": minor
---

Add offline deterministic handoff artifact gates: `check-merge-queue` (RFC-004 §4.10 ordered merge queues with rationale, prerequisites, stop conditions, post-step verification, and plan-only approval reminder; rejects filler and accepts explicit no-queue exemptions) and `check-handoff` (RFC-004 §4.11 observable `Commands/Method` provenance + `Progress/Checkpoints`, plus `--template`), with semantic valid/invalid fixture tests.
