# @build-once-spa/agentic

## 0.32.8

### Patch Changes

- 815e31c: Sync bundled `base-context` pack, offline fallback `rfcRef` defaults, and `build-once-spa.config.ts` to the `90`-rule `v2.92` `engineering-rfcs` manifest (`Closes #856`).
- 0f39cf2: Rewire bypassed SSOT constants and hoist high-frequency agentic-local atomic constants (`POLICY_VERDICT`, `CONFIG_JSON_ERROR`, `CURRENCY_TOKEN`) across `packages/agentic`.
- 42c7b17: Wire L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, and `PACKAGE_MANIFEST_FILENAME`) from `@build-once-spa/contracts/*` across `packages/agentic/src`.
- 2e8ae3b: Convert finite agentic union domains and implicit parser ladders to frozen SSOT domain objects (`RFC-001 §6.7.9` Pass 2).
- Updated dependencies [815e31c]
- Updated dependencies [33691e6]
- Updated dependencies [0bb886f]
- Updated dependencies [16fa0c5]
- Updated dependencies [9b6c916]
- Updated dependencies [cd68597]
  - @build-once-spa/governance@0.59.0
  - @build-once-spa/contracts@0.10.0

## 0.32.7

### Patch Changes

- 4c87833: Format `packages/agentic` and split `>150 LOC` modules for `RFC-001` compliance (Refs #842).
- Updated dependencies [ddf2eea]
- Updated dependencies [4d8486b]
  - @build-once-spa/governance@0.58.1

## 0.32.6

### Patch Changes

- Updated dependencies [5c13c0e]
- Updated dependencies [2370b94]
  - @build-once-spa/governance@0.58.0

## 0.32.5

### Patch Changes

- aeadedc: Hoist inline HTTP status literals to `HTTP_STATUS.*` from `@build-once-spa/contracts/http` and consolidate repeated CLI flag names into frozen domain enums across `agentic` CLI and `deploy-cli` controllers.
- Updated dependencies [6480eb7]
  - @build-once-spa/governance@0.57.3

## 0.32.4

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0
  - @build-once-spa/governance@0.57.2

## 0.32.3

### Patch Changes

- faaa8c6: Sync bundled `base-context` pack, offline fallback `rfcRef` defaults, and `build-once-spa.config.ts` to the finalized `113`-rule `v2.91` `engineering-rfcs` manifest (`Closes #826`).
- Updated dependencies [904f6b2]
- Updated dependencies [26e55b0]
- Updated dependencies [faaa8c6]
  - @build-once-spa/governance@0.57.1

## 0.32.2

### Patch Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
- Updated dependencies [55574ce]
- Updated dependencies [fdc61b4]
- Updated dependencies [2e75e6c]
- Updated dependencies [602cc05]
  - @build-once-spa/contracts@0.8.0
  - @build-once-spa/governance@0.57.0

## 0.32.1

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [4964cf2]
- Updated dependencies [cebac0b]
- Updated dependencies [fbc70e8]
  - @build-once-spa/governance@0.56.0
  - @build-once-spa/contracts@0.7.0

## 0.32.0

### Minor Changes

- 72dd4cb: Export `abStudyContract`, `abWorktreeRunner`, and `abTrialStats` via `./benchmark/*` subpaths and root `index.ts`.

### Patch Changes

- Updated dependencies [dfa188e]
  - @build-once-spa/governance@0.55.0

## 0.31.2

### Patch Changes

- 0545a6d: Lift closed-world `type:*` labels, backlog audit unions, and repeated defaults into frozen enum-objects, `is*` type guards, and centralized `*_DEFAULTS` (`#790`).
- Updated dependencies [0545a6d]
  - @build-once-spa/governance@0.54.1

## 0.31.1

### Patch Changes

- Updated dependencies [839f265]
  - @build-once-spa/governance@0.54.0

## 0.31.0

### Minor Changes

- d73f121: feat(agentic): add worktree A/B control rig and paired-stats runner for engineering-rfcs#251
- 1f17dc2: Add reusable `gh-pr-triage` skill (`packages/agentic/skills/gh-pr-triage/SKILL.md`) for GitHub PR check auditing, stalled-workflow diagnosis, and merge-queue triage.

### Patch Changes

- f3d8040: Consolidate Phase-4 config defaults (`AGENTIC_DEFAULTS`, `LLM_DEFAULTS`, `CANARY_DEFAULTS`) and extract router target labels into typed `targetCopy.ts` (`TARGET_LABEL_KEY`, `isTargetLabelKey`, `DEFAULT_TARGET_LABELS`, `resolveTargetLabel`).
- Updated dependencies [17a57d8]
  - @build-once-spa/governance@0.53.1

## 0.30.8

### Patch Changes

- Updated dependencies [63300f5]
  - @build-once-spa/governance@0.53.0

## 0.30.7

### Patch Changes

- b397c93: Narrow open `Record<string, ...>` hotspots in `harnessConfig`, `llm`, and `deploy-cli` release-channel merge.
- Updated dependencies [b6080bc]
- Updated dependencies [be13b60]
  - @build-once-spa/governance@0.52.0

## 0.30.6

### Patch Changes

- Updated dependencies [c3df6ba]
- Updated dependencies [b6afc35]
  - @build-once-spa/governance@0.51.0

## 0.30.5

### Patch Changes

- df9389e: Lift CLI response/error type codes, filter scope (`all`), and shared CLI envelope builders to L0 frozen enum-objects with runtime guards in `packages/agentic/src/cli/`.
- Updated dependencies [f81adc5]
  - @build-once-spa/governance@0.50.0

## 0.30.4

### Patch Changes

- Updated dependencies [b54d1c9]
  - @build-once-spa/governance@0.49.0

## 0.30.3

### Patch Changes

- Updated dependencies [da6692d]
  - @build-once-spa/governance@0.48.0

## 0.30.2

### Patch Changes

- Updated dependencies [b5de48e]
  - @build-once-spa/governance@0.47.0

## 0.30.1

### Patch Changes

- Updated dependencies [395ba2b]
  - @build-once-spa/governance@0.46.0

## 0.30.0

### Minor Changes

- 6dfdfdf: Add provider-agnostic OpenAI/Anthropic-compatible self-hosted LLM adapter (`createLlmAdapter`, `validateLlmEndpoint`, `LlmEndpointConfig` on `AgentTargetSpec` with fail-closed `local-only` egress enforcement and role-to-model alias resolution) and tool-calling & context-budget parity benchmark CLI (`build-once-agentic benchmark parity`, `runParityBenchmark`).

### Patch Changes

- Updated dependencies [8becf98]
  - @build-once-spa/governance@0.45.0

## 0.29.4

### Patch Changes

- Updated dependencies [1651add]
- Updated dependencies [e6f61e0]
  - @build-once-spa/governance@0.44.0

## 0.29.3

### Patch Changes

- Updated dependencies [4ad8e52]
- Updated dependencies [7836414]
  - @build-once-spa/governance@0.43.0

## 0.29.2

### Patch Changes

- Updated dependencies [0694efc]
  - @build-once-spa/governance@0.42.0

## 0.29.1

### Patch Changes

- Updated dependencies [437d112]
- Updated dependencies [2f2e2a9]
- Updated dependencies [8eb5f6f]
  - @build-once-spa/governance@0.41.0

## 0.27.0

### Minor Changes

- 86610d7: Add fail-closed subagent delegation engine, compact handoff envelope, structured child report validation, 5-harness headless launcher map, `build-once-agentic delegate` CLI command, and `delegate_task` MCP bridge (#138).

### Patch Changes

- Updated dependencies [aab4439]
  - @build-once-spa/governance@0.39.0

## 0.26.0

### Minor Changes

- 09fa580: feat(agentic): add 5-harness subagent adapters (`subagents sync|check`), shared `.agents/skills` parity, and hardened superset profile docs (`#138`, `#312`).

### Patch Changes

- Updated dependencies [3abe8f2]
  - @build-once-spa/governance@0.38.0

## 0.25.0

### Minor Changes

- a83ce7c: Harden `#261` evals (`RFC-001..007-*` + arbitrary registered rule IDs, `dedupeInheritedCore`/`cue-index` load-matrix checks, `transcript.jsonl` grading) and `#282` work-log validation (inline heredoc detection, `file://` script provenance links, `adaptive` mode), and wire `build-once-agentic eval` and `build-once-agentic worklog-check`.
- 215c20a: Add the provider-agnostic `backlog-management` skill (`SKILL.md` + executable `audit-backlog.ts`, `reconcile-priority.ts`, `detect-drift.ts` scripts) and `./backlog` library helpers (`auditBacklog`, `reconcileBacklogPriorityScores`, `detectBacklogDrift`) wired to `@build-once-spa/governance/tracker` priority scoring.

## 0.24.1

### Patch Changes

- Updated dependencies [6a60f05]
  - @build-once-spa/governance@0.37.0

## 0.24.0

### Minor Changes

- 4a4c5ff: Compile full 115-rule `engineering-rfcs` `v2.61` manifest into `packages/agentic/base-context/`, fix `secrets.*` in `if:` expression in `.github/workflows/sync-rfc-base-context.yml`, and filter `skipDirs` in `collectComplianceFiles` git diff mode.

### Patch Changes

- Updated dependencies [4a4c5ff]
  - @build-once-spa/governance@0.36.1

## 0.23.0

### Minor Changes

- 48f336c: Implement Epic #525 tickets #527, #528, and #529: add cross-org RFC base-context sync workflow, zero-lag pinned-manifest sync with task-profile/MCP toolFloor L0 scoping, and mechanical rule coverage + SKILL.md/modules spec-budget audits.

### Patch Changes

- Updated dependencies [d502352]
- Updated dependencies [48f336c]
  - @build-once-spa/governance@0.36.0

## 0.22.0

### Minor Changes

- e0e3b7c: Add deterministic `rfc-manifest.json` -> `base-context` compiler (`compileBaseContextFromManifest`, `context compile-base`), Strategy A 2-tier cue-grouped L0 digest (`format: 'cue-index'`, `mustOnlyIds`), `dedupeInheritedCore` multi-layer `core.md` deduplication, `context rule list --cue`, `context handoff --compact`, and `packages/agentic` CLI docs/test hardening.

### Patch Changes

- Updated dependencies [e0e3b7c]
  - @build-once-spa/governance@0.35.0

## 0.21.0

### Minor Changes

- 03a6d59: Propagate `RFC-001-SHARED-CORE-HARNESS-FIRST` (`SHOULD`) into bundled `@build-once-spa/agentic/base-context` (`core.md`, `modules/verification-delivery.md`, `rules/registry.json`, `manifest.json`) so external installers inherit the Shared-Core + Isolated Harness First -> Consumer Fan-Out invariant on `context sync`.

## 0.20.7

### Patch Changes

- Updated dependencies [7390244]
  - @build-once-spa/governance@0.34.0

## 0.20.6

### Patch Changes

- Updated dependencies [3a62ae4]
  - @build-once-spa/governance@0.33.0

## 0.20.5

### Patch Changes

- e60ba7b: Prune duplicate docs-tooling skills (`markdown-to-pdf-docs`, `oss-docs-and-demos`) from `@build-once-spa/agentic/skills`; canonical source is `@build-once-spa/docs-tooling/skills`.

## 0.20.4

### Patch Changes

- Updated dependencies [215075e]
  - @build-once-spa/governance@0.32.0

## 0.20.3

### Patch Changes

- d3dd2f7: Prune duplicate `rfc-001-audit`, `strict-ts-migration`, and `npm-package-publish` Agent Skills from `packages/agentic/skills/` now that they are co-located in `@build-once-spa/governance` and `@build-once-spa/npm-publisher`.

## 0.20.2

### Patch Changes

- c9c4f52: Co-locate governance (`rfc-001-audit`, `strict-ts-migration`) and publisher (`npm-package-publish`) Agent Skills with `skills/manifest.json` and `package.json#agentskills` metadata, and support `{ skills: [{ name, path }] }` discovery in `SkillRegistry`.
- Updated dependencies [c9c4f52]
  - @build-once-spa/governance@0.31.1

## 0.20.1

### Patch Changes

- Updated dependencies [74ede13]
- Updated dependencies [f910f30]
  - @build-once-spa/governance@0.31.0

## 0.20.0

### Minor Changes

- c4be2d3: Add repo-agnostic `metrics capture` and `metrics diff` engine (`@build-once-spa/governance/metrics`, `@build-once-spa/agentic/metrics`) covering workspace/module graph topology, `lint.placement` hits, encapsulation and arrow-first purity, dist raw/gzip and `npm pack` tarball bytes, `package.json` completeness, and timed command runs.

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [c4be2d3]
- Updated dependencies [482d723]
  - @build-once-spa/governance@0.30.0

## 0.19.0

### Minor Changes

- 2de9f89: Add agent tooling inventory/drift scanner (`./inventory`, `audit-agent-tooling` CLI) and pre-edit approval guardrails (`./guardrails`).
- fa3b4fc: **What Changed & Why:** Reconciled the 7 drifted generic skills with `v2.50`/`openwebclient` updates, authored and registered all 11 `#414` corpus skill packs (18 bundled skills total in alphabetical order), added schema-validated secret-/PII-free prompt provenance contracts plus `context mine-signals` (`#302`), and upstreamed the read-only, redacted `skills mine` CLI and library (`Refs bbcawodu/ai-context#70, bbcawodu/ai-context#69`).
- c139c3a: Add vendor-neutral model-guide and recurring-task runbook templates (`@build-once-spa/agentic/templates`) plus declarative `aiContext.workspace` schema and deterministic generator (`@build-once-spa/agentic/workspace`).

### Patch Changes

- Updated dependencies [88fcfeb]
- Updated dependencies [713d112]
- Updated dependencies [bc482a0]
- Updated dependencies [2d063e5]
  - @build-once-spa/governance@0.29.0

## 0.18.1

### Patch Changes

- Updated dependencies [93e2774]
  - @build-once-spa/governance@0.28.0

## 0.18.0

### Minor Changes

- 479b1e2: Enforce `no-undeclared-barrel-file` + internal barrel cleanup (`#453`), `topoAnalyzer` + `layerClassifier` + `architectureGate` + `ratchet` + `changedLinesTypeGate` (`#401`, `#404`, `#386`, `#387`), explicit package boundaries + `npm pack --dry-run` tarball hygiene + `@openclient/source` publish stripping (`#455`, `#419`, `#157`), and `context init`/`sync` `--scaffold` guard + single-source RFC pin consistency (`#61`, `#142`).

### Patch Changes

- Updated dependencies [479b1e2]
  - @build-once-spa/governance@0.27.0

## 0.17.0

### Minor Changes

- c45ce99: Add polymorphic harness config management (`harnessConfig`), unified bundled skills installation (`skills/harnessSkills`), and `build-once-agentic config|skills` CLI subcommands (#442).

### Patch Changes

- 116a771: Add configurable workspace dependency-depth guardrail (`lint.structure.dependencyDepth`, `analyzeWorkspaceDependencyDepth`, `checkWorkspaceDependencyDepth`, and `build-once-gov check-deps`), configurable encapsulation guardrails (`lint.structure.upwardImportDepth`, `lint.structure.moduleExports`, `lint.structure.unusedSymbols` flagging unused imports and test-only/unused exports) (`#447`), and expose decoupled lightweight subpath exports (`./config`, `./context`, `./handoff`, `./parallel`, `./tracker`, `./lint`, `./changeset`, `./validators`) without transitive TypeScript AST linter loading (`#445`).
- Updated dependencies [116a771]
- Updated dependencies [bff88cb]
  - @build-once-spa/governance@0.26.0

## 0.16.2

### Patch Changes

- Updated dependencies [e938b49]
  - @build-once-spa/governance@0.25.0

## 0.16.1

### Patch Changes

- Updated dependencies [3ab90e2]
  - @build-once-spa/governance@0.24.0

## 0.16.0

### Minor Changes

- 85022e4: Add RFC-006 Phase 1 efficiency circuit-breaker (`budget` CLI + pre-tool hook), `hooks` runner (`pre-commit`/`pre-push`/`pre-tool`/`pr-check`), and harness-agnostic visible work-log/progress contract (`progressContract`, `workLogValidator`).

### Patch Changes

- Updated dependencies [58bcde9]
  - @build-once-spa/governance@0.23.0

## 0.15.2

### Patch Changes

- Updated dependencies [6fb10b3]
  - @build-once-spa/governance@0.22.0

## 0.15.1

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.
- Updated dependencies [4d1c22d]
  - @build-once-spa/governance@0.21.1

## 0.15.0

### Minor Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.

### Patch Changes

- Updated dependencies [8712555]
  - @build-once-spa/governance@0.21.0

## 0.14.4

### Patch Changes

- Updated dependencies [2384468]
  - @build-once-spa/governance@0.20.0

## 0.14.3

### Patch Changes

- Updated dependencies [1144ce3]
  - @build-once-spa/governance@0.19.0

## 0.14.2

### Patch Changes

- Updated dependencies [7c8f446]
  - @build-once-spa/governance@0.18.0

## 0.14.1

### Patch Changes

- Updated dependencies [2dd90b7]
  - @build-once-spa/governance@0.17.0

## 0.14.0

### Minor Changes

- 90166b4: Promote `RFC-006-PARALLEL-INDEPENDENT-EXECUTION` (`BASE-PARALLEL-EXECUTION-11`) into `base-context`, add `--adaptive` (`8s -> 2s`) PR check poll decay to `watchChecks`, document hardened superset & single-active-profile switching in `packages/agentic/README.md`, and standardize neutral build/stamp step names in `pages.yml`.

## 0.13.0

### Minor Changes

- b7e653c: Promote universal multi-step/non-repo plan gating and `Running/Why/Result/Next` progress checkpoints (`MUST`) directly into `@build-once-spa/agentic/base-context`, document and test global `~/.config/ai-context/{modules,base-modules}` installation, and add the dual-mode clean-room non-repo transfer regression test suite (`cleanRoomTransfer.test.ts`) for Build-Once-SPA-Platform#314.

### Patch Changes

- Updated dependencies [72632ac]
  - @build-once-spa/governance@0.16.0

## 0.12.0

### Minor Changes

- 7184f30: Bundle sanitized baseline rule-symbol registry (`base-context/rules/registry.json`) and path resolvers (`AGENTIC_BASE_RULES_REGISTRY_PATH`, `resolveAgenticBaseRulesRegistryPath`).
- bff8cc2: Bundle sanitized `audit_rfc.py`, `audit_doc_hero.py`, and `audit_guide.py` skill scripts inside `@build-once-spa/agentic` (`#288`, refs `#273`).
- 59c73ee: Bundle `audit_external_links.py` and `md_to_pdf.py` under `@build-once-spa/agentic/skills/markdown-to-pdf-docs/scripts/` (`#289`, refs `#273`).
- 9eba4f6: Bundle the 7 universal engineering `SKILL.md` playbooks and `skills/manifest.json` inside `@build-once-spa/agentic` with `listBundledSkills`, `loadBundledSkillsManifest`, and `installBundledSkills` (`#273`).
- 6479b7b: Add declarative `aiContext.install` configuration contract in `@build-once-spa/governance` and `build-once-agentic context install [--check|--dry-run]` CLI wrapper over `contextInstall` (`#298`).

### Patch Changes

- Updated dependencies [96d595d]
- Updated dependencies [6479b7b]
- Updated dependencies [3d002e0]
- Updated dependencies [dbf8aeb]
- Updated dependencies [b8f955b]
- Updated dependencies [e255471]
- Updated dependencies [22227ff]
  - @build-once-spa/governance@0.15.0

## 0.11.0

### Minor Changes

- f28256e: Add configurable archive-coverage validation (`aiContext.coverage` / `context check-coverage` / `evaluateContextCoverage` / `formatContextCoverageReport`) with config defaults/merge, deterministic offline reports, CLI exit codes, fixture tests, docs, and changeset.
- ccc0f0f: Add configurable hook/agent-hook validation (`aiContext.hooks` / `context check-hooks` / `validateContextHooks` / `formatContextHooksReport`) with config defaults/merge, deterministic offline reports, CLI exit codes, fixture tests, docs, and changeset.

### Patch Changes

- Updated dependencies [f28256e]
- Updated dependencies [ccc0f0f]
  - @build-once-spa/governance@0.14.0

## 0.10.0

### Minor Changes

- 6cd54b4: Add configurable portable context bundle (`aiContext.bundle` + `context bundle`/`buildContextBundle`/`writeContextBundle`) and duplicate-content gate (`aiContext.duplicates` + `context check-duplicates`/`analyzeContextDuplicates`/`formatContextDuplicateReport`) with config defaults/merge, deterministic file/directory/skills rendering, symlink/ignore-pair/threshold handling, fixture tests, and docs.

### Patch Changes

- Updated dependencies [6cd54b4]
  - @build-once-spa/governance@0.13.0

## 0.9.0

### Minor Changes

- 00c619f: Add the bundled sanitized base context pack (`base-context/core.md`, anchored on-demand modules, `manifest.json` golden hash), export `AGENTIC_BASE_CONTEXT_DIR` and `resolveAgenticBaseContextDir()`, and migrate the platform repo overlay to `aiContext.extends` with duplicate baseline rules removed.

## 0.8.2

### Patch Changes

- 20040b0: Add `aiContext.extends` base context pack composition: ordered base packs (`core.md`, `modules/`, environment facts) load beneath local sources with deterministic core concatenation, module/fact override precedence (local wins), duplicate/missing pack errors (`extends-missing`, `extends-duplicate`), composed budget/rule-anchor/digest handling, and `loadExtendedContextSources` export.
- Updated dependencies [20040b0]
  - @build-once-spa/governance@0.12.0

## 0.8.1

### Patch Changes

- 0790017: Add shared context install layout and drift engine (`contextInstall.ts`): verified harness target matrix, portable registry target, injectable path resolution, declarative file/directory/pointer drift + byte-exact comparison, optional-dir policy, dry-run and idempotent apply helpers.
- Updated dependencies [0790017]
  - @build-once-spa/governance@0.11.0

## 0.8.0

### Minor Changes

- 7af4d51: Add `context rule resolve <ID>` offline resolver: registry id/one-hop alias resolution to authoritative anchored rule text, deterministic JSON/compact output, RFC manifest passthrough via pinned manifest, and exit codes 0/1/2.

### Patch Changes

- Updated dependencies [7af4d51]
  - @build-once-spa/governance@0.10.0

## 0.7.1

### Patch Changes

- c3bb237: Add optional `aiContext.rules` rule-symbol registry schema, deterministic L0 rule digest rendering, and context validation/sync fail-closed findings (`rules-registry-*`/`rule-*`); legacy context packs without a registry remain unchanged.
- Updated dependencies [c3bb237]
  - @build-once-spa/governance@0.9.0

## 0.7.0

### Minor Changes

- c8f5ce5: Add configurable `workLog` setting (`false | true | { verbosity?, delimiter?, requireScriptLinks? }`) with runtime validation and default detailed baseline; `context handoff --template` honors the resolved setting.
  Use consistent `Checkpoint # - title` headings and separate completed checkpoints with a clear `---` delineator.

### Patch Changes

- Updated dependencies [c8f5ce5]
- Updated dependencies [14b5a77]
- Updated dependencies [f4d5365]
  - @build-once-spa/governance@0.8.0

## 0.6.0

### Minor Changes

- 69ef426: Add one offline deterministic handoff artifact gate: pure `validateHandoffArtifacts` / `HANDOFF_ARTIFACT_TEMPLATE` exports in governance (merge-queue + method-provenance rule packs) and one existing CLI surface in agentic (`build-once-agentic context handoff --check <file> --require all|merge-queue|provenance` / `--template`). PR-body sections are context-triggered via `changesetPolicy.conditionalPrBodySections`, rendered dynamically by `render-checklist` and enforced by existing `check-changeset` only when changed files or labels match — keeping the PR template free of always-present fields.

### Patch Changes

- Updated dependencies [0d52cba]
- Updated dependencies [69ef426]
  - @build-once-spa/governance@0.7.0

## 0.5.3

### Patch Changes

- Updated dependencies [2759d0e]
  - @build-once-spa/governance@0.6.0

## 0.5.2

### Patch Changes

- 7d2f65d: Reinforce the RFC-004 plan/ticket-creation gate in generated project context scaffolds and multi-tool handoff prompts, with test coverage.
- Updated dependencies [7d2f65d]
  - @build-once-spa/governance@0.5.1

## 0.5.1

### Patch Changes

- Updated dependencies [cbbb082]
- Updated dependencies [7689fb3]
  - @build-once-spa/governance@0.5.0

## 0.5.0

### Minor Changes

- 81bfcbd: Add `build-once-agentic watch-checks` for fail-fast PR check watching with sibling-check snapshots, metadata-only vs code-failure classification, and compact failed-step log digests (`--repo`, `--pr`, `--fail-fast`, `--compact`, `--json`).

### Patch Changes

- Updated dependencies [5cba552]
- Updated dependencies [41b8d73]
  - @build-once-spa/governance@0.4.0

## 0.4.1

### Patch Changes

- Updated dependencies [017aef3]
  - @build-once-spa/governance@0.3.0

## 0.4.0

### Minor Changes

- 99d8076: ### What Changed & Why It Matters
  
  Brings all six agentic control-plane pillars (`RFC-007`) to executable parity and enables seamless, privacy-safe adoption of alternative coding tools (`Freebuff`, `OpenCode`, `Claude Code`, `Codex CLI`, `Gemini CLI`, `Cursor`, `Copilot`, `Aider/Ollama`) while cutting agent token burn during verification loops:
  
  - **`@build-once-spa/agentic`:** Added top-level `build-once-agentic handoff --to <tool>` (`#60`, `RFC-006 §2.4`) with `403 PRIVACY_EGRESS_BLOCKED` fail-closed protection and deterministic Turn-1 `CONTEXT_ECHO` verification; expanded `DEFAULT_AGENT_TARGETS` from 7 to 11 tools; added decomposed focused sub-module matching in `DEFAULT_CONTEXT_PROFILES`; added empirical quota/cost advisories (`--agy-remaining-pct`) to `observe summary`; added `--compact` single-line output across commands; aligned `AGENTIC_CLI_VERSION` to `0.3.0`.
  - **`@build-once-spa/governance`:** Added delta-first `--compact` mode (`lint`, `rfc-score`, `check-changeset`, `check-pr`, `check-quality`, `coverage-gate`); added zero-dependency `<= 600`-token stdio JSON-RPC 2.0 MCP server via `build-once-gov mcp [--task-class <cls>]` (`#37`); enforced uniform `AGENTIC_KILL_SWITCH=1` (`409 Kill Switch Active`) across remote mutating commands (`ticket-delivery`, `sync-parent-issue`, `setup-app-secrets`, and MCP `ticket_delivery`).
  - **`@build-once-spa/deploy-cli` & CI:** Added `--verify-url <origin>` post-rollback SHA verification (`422` fail-closed on mismatch) to `rollback` and wired it into `reusable-firebase-hosting-deploy.yml`.
  - **Agent-Native Discovery (`#36`):** Added root `llms.txt` and truncation-proof `docs/agent-setup.md` (`End of setup file.`).

### Patch Changes

- Updated dependencies [99d8076]
- Updated dependencies [b055f41]
- Updated dependencies [a26cb2b]
- Updated dependencies [02b28a7]
  - @build-once-spa/governance@0.2.0

## 0.3.0

### Minor Changes

- b1d3e74: ### What Changed & Why It Matters
  
  Implements `RFC-007 §3` Least-Privilege Tool Floor & MCP Server Filtering (`#66`) in `@build-once-spa/agentic`:
  
  - Adds per-task-class capability/glob allowlists, denylists, and parked skill packs across all six canonical task classes (`DEFAULT_TOOL_FLOOR_PROFILES`, `resolveToolFloorProfile`, `evaluateMcpToolAccess`, `filterMcpToolsForTaskClass`).
  - Adds task-scoped adapter generation (`renderFocusedTaskAdapter`, `renderToolFloorAdapterSection`, and `build-once-agentic context render-profile --profile <cls>`) embedding only task-relevant `L2` modules and the per-task-class tool-floor allowlist block (`<!-- tool-floor: taskClass=... -->`) without drifting root adapters.
  - Adds a fail-closed MCP JSON-RPC 2.0 filter server (`createFilteredMcpServer`) that filters `tools/list`, guards `tools/call`, unconditionally preserves the Zone 1 human approval gate, enforces `AGENTIC_KILL_SWITCH=1`, and exposes the `build-once-agentic tool-floor` CLI command.
- e477fdc: ### What Changed & Why It Matters
  
  Implements `RFC-007 Chapter 02 §4` Structured Agent-Run Session Observability (`#64`) in `@build-once-spa/agentic`:
  
  - Adds an append-only, gitignored JSONL session ledger (`appendSessionTelemetry`, `readSessionTelemetryLedger`, `resolveTelemetryLedgerPath` supporting `--ledger` > `AGENTIC_TELEMETRY_PATH` > `.ai/telemetry/sessions.jsonl`) and cost/footprint aggregator (`summarizeSessionTelemetry`).
  - Enforces `RFC-007 §4.2` fail-closed zero-secret/zero-raw-prompt validation (`TelemetryValidationError`) blocking API tokens, PEM keys, email PII, newlines, and oversized snippets before persistence.
  - Adds 3-line Markdown PR summary generation (`renderSessionPrSummary`) and the `build-once-agentic observe <record|summary|pr-summary>` CLI subcommands.

## 0.2.0

### Minor Changes

- 2f82ed4: ### What Changed & Why It Matters
  
  Implements `RFC-007 §2` Focused Context Profiles (`#65`) in `@build-once-spa/agentic`:
  
  - Defines the 6 canonical task classes (`read-only-audit`, `docs-only`, `code-and-unit-test`, `ui-surface`, `cloud-iam-or-ci`, `release-or-incident`) with per-task-class `L2` module globs, `L3` environment loading toggles, and active byte ceilings (`DEFAULT_CONTEXT_PROFILES`).
  - Adds `evaluateContextProfile`, `evaluateAllContextProfiles`, `resolveContextProfileSpec`, and `formatContextProfilesReport`, and wires `--profile <cls|all>` into `build-once-agentic context check --report` and `context sync --report` to report exact active bytes, estimated tokens (`bytes/4`), and token savings versus loading all modules.

## 0.1.1

### Patch Changes

- 54a00fb: ### What Changed & Why It Matters
  
  Adds `resolveAgentTarget` and `build-once-agentic route` (`#61`) to `@build-once-spa/agentic` so developers and agent harnesses can deterministically route tasks across `C0`–`C3` cost classes and `F0`–`F3` operational freedom tiers without burning frontier quota on mechanical work or getting locked out by `429` windows.
  
  - Enforces `RFC-004 §3.2` privacy egress guards (blocking ad/training-funded free tiers on `private-repo` and restricting `restricted-local` to `C0_LOCAL_FREE`), `< 20%` / `429` failover across independent `C2` pools, `refusal-fallback` escalation to `F2`/`F3`, and granular per-repo/path/task-class/role policy overrides.
- Updated dependencies [2145954]
- Updated dependencies [ee8bfbc]
  - @build-once-spa/governance@0.1.10
