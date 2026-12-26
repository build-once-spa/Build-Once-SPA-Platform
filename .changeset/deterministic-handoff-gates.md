---
"@build-once-spa/governance": minor
"@build-once-spa/agentic": minor
---

Add one offline deterministic handoff artifact gate: pure `validateHandoffArtifacts` / `HANDOFF_ARTIFACT_TEMPLATE` exports in governance (merge-queue + method-provenance rule packs) and one existing CLI surface in agentic (`build-once-agentic context handoff --check <file> --require all|merge-queue|provenance` / `--template`). PR-body sections are context-triggered via `changesetPolicy.conditionalPrBodySections`, rendered dynamically by `render-checklist` and enforced by existing `check-changeset` only when changed files or labels match — keeping the PR template free of always-present fields.
