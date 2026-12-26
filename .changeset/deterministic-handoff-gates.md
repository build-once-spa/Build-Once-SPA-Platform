---
"@build-once-spa/governance": minor
"@build-once-spa/agentic": minor
---

Add one offline deterministic handoff artifact gate: pure `validateHandoffArtifacts` / `HANDOFF_ARTIFACT_TEMPLATE` exports in governance (merge-queue + method-provenance rule packs) and one existing CLI surface in agentic (`build-once-agentic context handoff --check <file> --require all|merge-queue|provenance` / `--template`). PR-body fields are declarative via `changesetPolicy.requiredPrBodySections` + `PULL_REQUEST_TEMPLATE.md` headings (`Merge Queue`, `Commands/Method`, `Progress/Checkpoints`), enforced by existing `check-changeset`.
