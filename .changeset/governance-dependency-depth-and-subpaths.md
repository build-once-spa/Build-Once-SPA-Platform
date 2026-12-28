---
'@build-once-spa/governance': minor
'@build-once-spa/agentic': patch
'@build-once-spa/deploy-cli': patch
---

Add configurable workspace dependency-depth guardrail (`lint.structure.dependencyDepth`, `analyzeWorkspaceDependencyDepth`, `checkWorkspaceDependencyDepth`, and `build-once-gov check-deps`), configurable encapsulation guardrails (`lint.structure.upwardImportDepth`, `lint.structure.moduleExports`, `lint.structure.unusedSymbols` flagging unused imports and test-only/unused exports) (`#447`), and expose decoupled lightweight subpath exports (`./config`, `./context`, `./handoff`, `./parallel`, `./tracker`, `./lint`, `./changeset`, `./validators`) without transitive TypeScript AST linter loading (`#445`).
