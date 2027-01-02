# @build-once-spa/governance

## 0.59.0

### Minor Changes

- 33691e6: Upgrade `literalCensus` (`audit-literals`) to classify `TemplateExpression` AST nodes into `STRUCTURED_TEMPLATE_CANDIDATE` vs `TEMPLATE_PROSE_OR_GLUE` with 100% template accounting, promote repeated static skeletons across `>= 2` files, and report top repeated template skeletons and `TemplateHead` prefixes in JSON and Markdown output.

### Patch Changes

- 815e31c: Sync bundled `base-context` pack, offline fallback `rfcRef` defaults, and `build-once-spa.config.ts` to the `90`-rule `v2.92` `engineering-rfcs` manifest (`Closes #856`).
- 16fa0c5: Rewire bypassed SSOT constants (`HTTP_STATUS.OK`, `CLI_RESPONSE_TYPE.OK`, `INVARIANT_RATCHET_MODE`, `CLI_OUTPUT_FORMAT.JSON`, `GOV_CLI_FLAG`, `USER_AGENT`) and hoist high-frequency governance-local atomic constants (`GOV_ENV_VAR`, `CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG`) across `packages/governance`.
- 9b6c916: Wire `@build-once-spa/contracts/*` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) across `packages/governance/src`.
- cd68597: Consolidate 8 duplicate governance lint mode unions onto `InvariantRatchetMode` and freeze `VerificationFloor`, `VerificationTier`, `TicketCreationFloor`, `DeliveryState`, `DeliveryEvent`, and `HandoffArtifactRequirement` with table-driven FSM and CLI dispatch.
- Updated dependencies [0bb886f]
- Updated dependencies [538dc2e]
  - @build-once-spa/contracts@0.10.0
  - @build-once-spa/math@0.2.2

## 0.58.1

### Patch Changes

- ddf2eea: Tighten `maxActiveRules` default from 125 to 100 and support `maxLineLength: 0` to disable line-length checks while enforcing structural `antiGolf` rules at `error`.
- 4d8486b: Format `packages/governance` and split `>150` effective LOC modules into cohesive helpers (`Refs #842`).

## 0.58.0

### Minor Changes

- 5c13c0e: Add zero-dependency 3-layer anti-golfing enforcement inside `@build-once-spa/governance`:
  - **Layer C + Layer B metric (`modularLoc.ts`)**: `countModularLoc` excluding contiguous leading `import` declarations and `/** ... */` JSDoc blocks, `countLogicalAstLoc` for formatting-invariant AST counting, and `computeFileLocMetric` (`effectiveLoc = max(modularLoc, logicalAstLoc)`).
  - **Layer A (`antiGolfCheck.ts`)**: Deterministic AST checks (`MULTI_STMT_LINE`, `THROWAWAY_TUPLE_DESTRUCTURE`, `MAX_LINE_LENGTH`, `CRAMPED_BLOCK_OR_LITERAL`, `DEAD_VOID_OR_TRUTHY_FALLBACK`) wired via `lint.readability.antiGolf` (`warn` | `error` | `off`) and `RFC-001-LOSSLESS-MODULAR-DECOMPOSITION` remediation hints.
  - **Layer B formatter (`codeFormatEngine.ts`, `build-once-gov format`)**: Zero-dep `ts.LanguageService` + safe AST expansion formatter with `--check` and `--write` CLI modes.

### Patch Changes

- 2370b94: Fix AST comment detection, throwaway tuple type preservation, child-edit shadowing, and fixed-point idempotency in readability formatter and anti-golf scanner.

## 0.57.3

### Patch Changes

- 6480eb7: Hoist repeated CLI flag names and CI status context states/conclusions into frozen closed enums and coupled registries.

## 0.57.2

### Patch Changes

- 1ec20af: Add frozen `HTTP_STATUS` constants to `@build-once-spa/contracts`, replace inline status literals across governance CLI controllers, and exclude test/fixture/mock directories while classifying declarative configs and frozen catalogs as `STRUCTURAL_OR_SSOT` in `literalCensus`.
- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0

## 0.57.1

### Patch Changes

- 904f6b2: Fail closed in `resolveLiveManifestForSync`, `syncContext`, and `checkContext` when offline fallback resolves a stale manifest version (unless `allowOfflineFallback: true` is explicitly passed), and verify every active `RFC-*` rule from a live/local manifest exists in the compiled/merged rule registry.
- 26e55b0: Calibrate Goodhart audit-rules version-delta calculation, lint remediation rule IDs, and literal-census `LANGUAGE_PRIMITIVE` / `PROTOCOL_TRANSPORT` classification parity (`§6.10` + `§6.7.8`).
- faaa8c6: Sync bundled `base-context` pack, offline fallback `rfcRef` defaults, and `build-once-spa.config.ts` to the finalized `113`-rule `v2.91` `engineering-rfcs` manifest (`Closes #826`).

## 0.57.0

### Minor Changes

- fdc61b4: Add `build-once-gov audit-literals` repeatable 100% TypeScript AST literal census command and modular `literalCensus` engine (`LITERAL_CENSUS_CLASS`, `LITERAL_CLASS_REGISTRY`, `classifyLiteralNode`, `runLiteralCensus`, and JSON/Markdown formatters).
- 602cc05: Complete `regexDiscipline` CLI & matcher wiring, replace raw mode literals with `RULE_MODE.*`, and add `errorCodeRegistryCheck` and `computedEnumKeysCheck` guards (default `warn`).

### Patch Changes

- 2e75e6c: Couple `ContextBundleErrorCode`, `SOPH_ATTRIBUTION_ERROR_CODE`, `UiGateErrorCode`, and `WaiverValidationErrorCode` into frozen `Readonly<Record<ErrorCode, Descriptor>>` registries and wire their error constructors and builders.
- Updated dependencies [55574ce]
  - @build-once-spa/contracts@0.8.0

## 0.56.0

### Minor Changes

- cebac0b: Add `regex-discipline` lint guard (stateful `/g`/`/y` `.test()`/`.exec()` hazard check and cross-file repeated non-trivial regex detector), add `*_LABEL_KEYS = [...] as const` copy-key tuple detection under `no-inline-ui-copy`, and fix stateful `/g` `.exec()` loops in `runtimeEngineClassifier` and `exportMapLint`.

### Patch Changes

- 4964cf2: Rename default `build-once-delivery` workflow scaffold to `CI & Deploy` and separate `sync-delivery-tickets` (`Ticket Delivery Sync`) into a downstream job in reusable deploy workflows.
- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/contracts@0.7.0

## 0.55.1

### Patch Changes

- e59d01d: Lazy-load the optional `typescript` peer dependency in `initQuickstart` only when `--brownfield` is used so `build-once-gov --help` and non-AST commands succeed without `typescript` installed.

## 0.55.0

### Minor Changes

- dfa188e: Add cross-package closed-world enum seam duplicate guard (`checkCrossPackageSeamDuplicates`) wired into `closedWorldEnums` / `runRfcLint` and workspace uniform governance/RFC cohort parity guard (`checkUniformLensParity`) exported via `@build-once-spa/governance/workspace`.

## 0.54.1

### Patch Changes

- 0545a6d: Lift closed-world `type:*` labels, backlog audit unions, and repeated defaults into frozen enum-objects, `is*` type guards, and centralized `*_DEFAULTS` (`#790`).

## 0.54.0

### Minor Changes

- 839f265: Always surface `examplesRef` alongside `fixSuggestion` in `context rule resolve`, compiled base-context modules, `rfc-score` findings and formatters, and `lint` remediation hints.

## 0.53.1

### Patch Changes

- 17a57d8: Consolidate repeated HTTP, provider, CLI, VCS, scaffold, and governance defaults into frozen domain-scoped `*Defaults.ts` modules.

## 0.53.0

### Minor Changes

- 63300f5: Add high-precision AST validators `no-inline-ui-copy` and `no-repeated-config-defaults` (`v2.88`) with `warn` defaults, `error` ratchet support, `runRfcLint` integration, and unit/false-positive fixture tests.

## 0.52.0

### Minor Changes

- be13b60: Enforce `checkEscapeHatchConfig` in `runRfcLint` for newly added `allowedCastFiles` and `allowedDirs` entries without explicit waiver rationale and ticket reference, and add unit tests for `tsconfig.test.json` strict-flag downgrade rejection and escape-hatch lint validation.

### Patch Changes

- b6080bc: Lift canonical 13-key RFC diagnostic factory (`createRfcFinding` / `createRfcFindingFromRule`) and closed-world verification/parallel status enums (`PARALLEL_TASK_STATUS`, `VERIFICATION_STATUS`) with `is*` runtime guards.

## 0.51.0

### Minor Changes

- c3df6ba: Enforce workflow Gov-CLI version-pin and ruleset-to-workflow job-name parity in `build-once-gov check-quality` (`#750`).

### Patch Changes

- b6afc35: Upgrade `checkChangesetPresence` to verify per-package `.changeset/*.md` frontmatter coverage for modified non-private publishable packages (`UNCOVERED_PUBLISHABLE_PACKAGE`) and support `No release: <reason>` PR-body opt-out.

## 0.50.0

### Minor Changes

- f81adc5: Lift repeated governance rule mode/severity (`RULE_MODE`, `RULE_SEVERITY`), RFC normative tier (`RFC_RULE_TIER`), and tracker issue state (`TRACKER_ISSUE_STATE`) literals into frozen enum modules with runtime type guards (`RFC-001 §6.7`).

## 0.49.0

### Minor Changes

- b54d1c9: Add frozen outreach/promotional filename and promo content pattern guards (`FORBIDDEN_OUTREACH_FILENAMES`, `FORBIDDEN_PROMO_CONTENT_PATTERNS`) to `runPublishSafetyAudit`, and reframe governance quick-start demo documentation.

### Patch Changes

- Updated dependencies [e2240f9]
  - @build-once-spa/contracts@0.6.0

## 0.48.0

### Minor Changes

- da6692d: Add mechanical AST check for RFC-001 v2.87 L0 literal/object lifting in `closedWorldEnums`, detecting cross-file repeated discriminant string literals (`>= 2` files) and open `Record<string, ...>` keyed by known closed-world domains while exempting standard DOM/HTML/CSS tokens, one-off UI prose, and test/fixture files.

## 0.47.1

### Patch Changes

- 0810b8d: Remove `'crunchyroll'` from `PROVIDER_LITERALS` in `uiProviderBranchCheck`.

## 0.47.0

### Minor Changes

- b5de48e: Add transitive workspace surface impact resolver, working-tree diff parity in `check-changeset`, `[x] UI Surface` visual-evidence cross-check, `requireVerifiedNoVisualChange` enforcement, and `build-once-gov impact` CLI subcommand.

## 0.46.0

### Minor Changes

- 395ba2b: Add 1-line closed-world enum guard and parser helpers (`@build-once-spa/contracts`), extend `checkStrictTsConfig` to block strict flag downgrades in `tsconfig.test.json` and workspace tsconfigs, fail closed on unjustified `allowedCastFiles`/`allowedDirs` additions and omitted `--base` with `--body-file` in `check-changeset`, and enable `exactOptionalPropertyTypes` across `tsconfig.test.json` and `@build-once-spa/cdk-spa-preview`.

### Patch Changes

- Updated dependencies [395ba2b]
  - @build-once-spa/contracts@0.5.0

## 0.45.0

### Minor Changes

- 8becf98: Add introduced-vs-modified sophistication attribution (`sophAttribution.ts`), language-aware pattern scoring, Draft 2020-12 JSON Schema validation, Markdown/CSV formatters, and `build-once-gov soph-attribution` CLI gate.

## 0.44.0

### Minor Changes

- 1651add: Add anti-metrics and fairness guardrails (`evaluateAntiMetricsGuardrails`, `validateAntiMetricsInput`, `ANTI_METRICS_REPORT_JSON_SCHEMA`, and `build-once-gov anti-metrics-guardrails`) enforcing no whole-file legacy penalties, no commit-count-only ranking, no punitive collaboration/departure scoring, two-period level decision thresholds, and coaching vs. calibrated-level isolation.
- e6f61e0: Enforce workspace custom source `customConditions` (e.g. `@openclient/source`, `@build-once-spa/source`) across `tsconfig.test.json` and `apps/*/tsconfig.json`, and require local `apps/<app>/tsconfig.json` files for IDE discoverability under `RFC-001-STRICT-TSCONFIG`.

## 0.43.0

### Minor Changes

- 4ad8e52: Add `checkDuplicatedProtocolLiterals` AST rule inside `closedWorldEnums` to flag duplicated `observedAttributes` and custom event protocol literals.

### Patch Changes

- 7836414: Bump `@build-once-spa/contracts` to include subpath exports (`./governance`, `./hydration`, `./span`, `./loading`), update `@build-once-spa/governance` to require `@build-once-spa/contracts@^0.3.0`, and add a mechanical workspace subpath-exports and dependency-range guard in `@build-once-spa/governance`.
- Updated dependencies [7836414]
  - @build-once-spa/contracts@0.4.0

## 0.42.0

### Minor Changes

- 0694efc: Add reactive `build-once-gov watch-ci` CLI subcommand for batched multi-repo GraphQL CI polling, adaptive backoff, merge conflict detection, fail-fast log tail extraction, and optional notifications.

## 0.41.0

### Minor Changes

- 437d112: Externalize personal/org governance defaults into `authorOrgDefaults` and add `RULE_BASIS`, `isRuleBasis`, `org-recommended`, and `author-strict` opt-in presets aligned with `engineering-rfcs#229`.
- 2f2e2a9: Add mechanical `@deprecated` TypeScript AST guard (`checkDeprecationDiscipline`, `DEPRECATION_CHECK_MODE`, `DEPRECATION_VIOLATION_CODE`) enforcing replacement pointers, sunset/tracking bounds, expiration checks, and zero internal self-consumption.
- 8eb5f6f: Require a `.changeset/*.md` entry in `evaluateChangeset` PR policy when runtime package source (`packages/*/src/**`) changes in repositories configured with Changesets.

## 0.39.0

### Minor Changes

- aab4439: Standardize CI check & workflow job naming in governance scaffolds, add a `SHOULD` warning in `workflowHygieneCheck` for caller==callee `<X> / <X>` job-name stutters, and align platform reusable workflows (`Refs #553`).

## 0.38.0

### Minor Changes

- 3abe8f2: Pool `coverage-gate` stateless unit tests across `os.availableParallelism()` workers using `--test-isolation=none --test-shard=i/N`, isolate configured `isolatedTests` in a `--test-isolation=process` bucket, and aggregate unified `NODE_V8_COVERAGE` totals against RFC-001 §10.4 thresholds.

## 0.37.0

### Minor Changes

- 6a60f05: Add v2.62 Distinguished-Engineer invariant AST/workspace validators (`no-reflect-any-escape`, `workspace-dep-and-dir-hygiene`, `no-synonym-aliases`, `exhaustive-typed-registries`) defaulting to `warn` with `error` ratchet support.

## 0.36.1

### Patch Changes

- 4a4c5ff: Compile full 115-rule `engineering-rfcs` `v2.61` manifest into `packages/agentic/base-context/`, fix `secrets.*` in `if:` expression in `.github/workflows/sync-rfc-base-context.yml`, and filter `skipDirs` in `collectComplianceFiles` git diff mode.

## 0.36.0

### Minor Changes

- d502352: Decouple `reusable-pr-merge-gate.yml` into parallel `static-checks` and `unit-tests` jobs gating `build`, add `post-build-command` scaffold support, and gate `shared-build` in `build-once-delivery.yml` on parallel `typecheck-and-lint` and `coverage-and-integration-gate`.
- 48f336c: Implement Epic #525 tickets #527, #528, and #529: add cross-org RFC base-context sync workflow, zero-lag pinned-manifest sync with task-profile/MCP toolFloor L0 scoping, and mechanical rule coverage + SKILL.md/modules spec-budget audits.

## 0.35.0

### Minor Changes

- e0e3b7c: Add deterministic `rfc-manifest.json` -> `base-context` compiler (`compileBaseContextFromManifest`, `context compile-base`), Strategy A 2-tier cue-grouped L0 digest (`format: 'cue-index'`, `mustOnlyIds`), `dedupeInheritedCore` multi-layer `core.md` deduplication, `context rule list --cue`, `context handoff --compact`, and `packages/agentic` CLI docs/test hardening.

## 0.34.0

### Minor Changes

- 7390244: Default PR-metadata lint rules (`requiredBodySectionsMode`, `conventionalTitle`, `ticketPolicy`, `diffSizeBudget`, `visualEvidence`, `conditionalPrBodySections`, `operationalChecklist`, `previewTesting`) to `warn` while keeping `publishSafety` strictly `error`.

## 0.33.0

### Minor Changes

- 3a62ae4: Extend `granularImports` `no-wildcard-reexport` to ban all wildcard `export *` and `export type *` re-exports (both external and local `./`, `../`, `#` specifiers via `checkNoLocalWildcardReexport`, default `true`).

## 0.32.0

### Minor Changes

- 215075e: Split `pr-policy.yml` (`PR Policy`) out of `build-once-delivery.yml` and `pr-merge-gate.yml` scaffolds so PR metadata edits (`edited`, `labeled`, `unlabeled`) no longer trigger or cancel full CI/build/deploy workflows.

## 0.31.1

### Patch Changes

- c9c4f52: Co-locate governance (`rfc-001-audit`, `strict-ts-migration`) and publisher (`npm-package-publish`) Agent Skills with `skills/manifest.json` and `package.json#agentskills` metadata, and support `{ skills: [{ name, path }] }` discovery in `SkillRegistry`.

## 0.31.0

### Minor Changes

- 74ede13: Create Wave-0 `@build-once-spa/docs-tooling` (`./pdf`, `./tables`, `./skills`) with Chrome HTML/Markdown-to-PDF rendering, Markdown table helpers, and co-located `markdown-to-pdf-docs` + `oss-docs-and-demos` Agent Skills (`tools/render-docs-pdf.ts` delegates to it), and add opt-in `lint.placement.genericBuckets` and `lint.placement.skillDomainAffinity` checks to `@build-once-spa/governance`.
- f910f30: Add configurable 3-class `runtimeEngines` structural lint (`class-a-browser`, `class-b-node`, `class-c-private`) enforcing `engines.node` lower-bound LTS hygiene (`RFC-001-RUNTIME-ENGINE-HYGIENE`), banning pure-JS upper bounds (`RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND`), validating root `devEngines.runtime` against `.nvmrc`, and removing Node `engines` constraints from pure Class A browser/isomorphic packages (`@build-once-spa/vite`, `@build-once-spa/webpack`) (`#487`).

## 0.30.0

### Minor Changes

- c4be2d3: Add repo-agnostic `metrics capture` and `metrics diff` engine (`@build-once-spa/governance/metrics`, `@build-once-spa/agentic/metrics`) covering workspace/module graph topology, `lint.placement` hits, encapsulation and arrow-first purity, dist raw/gzip and `npm pack` tarball bytes, `package.json` completeness, and timed command runs.
- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

### Patch Changes

- Updated dependencies [482d723]
  - @build-once-spa/math@0.2.1

## 0.29.0

### Minor Changes

- 88fcfeb: Create canonical Wave-0 `@build-once-spa/math` package (`./scalar`, `./geometry`, `./scroll`, `./stats`, `./quantize`, `.`), migrate `@build-once-spa/governance` off its local continuous quantizer copy, add `newFilesStrictness` / `baseRef` / `newFiles` ratcheting to `lint.functions`, and enable `0.25` / new-file `1.0` enforcement across Platform.
- bc482a0: Add opt-in `lint.placement` deterministic module placement checks (`lifecycleEnvCheck`, `disconnectedIslandCheck`, `dependencyGravityCheck`) under `RFC-001-DETERMINISTIC-MODULE-PLACEMENT` and `RFC-001-PLACEMENT-COHESION`.
- 2d063e5: Add 4-tier CDP UI verification gate (`@build-once-spa/governance/ui-gate`) with deterministic CDP mouse drag builders, media emulation helpers, and Light/Dark Shadow DOM WCAG contrast assertions.

### Patch Changes

- 713d112: Run `pr-policy-gate` at Wave 0 without blocking on build/deploy jobs and include `ready_for_review`, `edited`, `labeled`, and `unlabeled` PR triggers in generated `CI` workflows.
- Updated dependencies [88fcfeb]
  - @build-once-spa/math@0.2.0

## 0.28.0

### Minor Changes

- 93e2774: Add reusable continuous-to-discrete quantizer (`createContinuousQuantizer`, `createUniformQuantizer`), configurable continuous arrow-first function lint (`lint.functions` / `RFC-001-PREFER-ARROW-FUNCTIONS`), and `pull_request.types` (`ready_for_review`, `edited`, `labeled`, `unlabeled`) across Platform workflows and governance scaffolds.

## 0.27.0

### Minor Changes

- 479b1e2: Enforce `no-undeclared-barrel-file` + internal barrel cleanup (`#453`), `topoAnalyzer` + `layerClassifier` + `architectureGate` + `ratchet` + `changedLinesTypeGate` (`#401`, `#404`, `#386`, `#387`), explicit package boundaries + `npm pack --dry-run` tarball hygiene + `@openclient/source` publish stripping (`#455`, `#419`, `#157`), and `context init`/`sync` `--scaffold` guard + single-source RFC pin consistency (`#61`, `#142`).

## 0.26.0

### Minor Changes

- 116a771: Add configurable workspace dependency-depth guardrail (`lint.structure.dependencyDepth`, `analyzeWorkspaceDependencyDepth`, `checkWorkspaceDependencyDepth`, and `build-once-gov check-deps`), configurable encapsulation guardrails (`lint.structure.upwardImportDepth`, `lint.structure.moduleExports`, `lint.structure.unusedSymbols` flagging unused imports and test-only/unused exports) (`#447`), and expose decoupled lightweight subpath exports (`./config`, `./context`, `./handoff`, `./parallel`, `./tracker`, `./lint`, `./changeset`, `./validators`) without transitive TypeScript AST linter loading (`#445`).
- bff88cb: - Add `lint.structure.granularImports` AST enforcement (`prefer-subpath-import`, `no-namespace-import`, `no-wildcard-reexport`, `strict-type-only-imports`, and `no-self-barrel-import`) with lightweight config isolation and `package.json#exports` caching (#451).
  - Introduce Tier-1 zero-dependency `@build-once-spa/contracts` (`EnvTier`, `LoggerLike`, `EventBus`, `ReactiveStore`, `Signal`, `PluginRegistry`, `TelemetryEnvelope`) across `.` and `./env`, `./logging`, `./events`, `./state`, `./plugins`, `./telemetry` subpaths.
  - Standardize default `build-once-delivery` workflow name to `CI` across platform CI and `repo sync` future-repo templates (#452).

## 0.25.0

### Minor Changes

- e938b49: Add configurable task-size soft-cap policy (`evaluateTaskSoftCap`, `DEFAULT_TASK_SOFT_CAP_POLICY`), 30-day PR sizing calibration audit (`evaluateTaskSizingCalibration`), CLI flags on `ticket-create-validate`, and parallel `t = 0` CI verification triggers (#435).

## 0.24.0

### Minor Changes

- 3ab90e2: Deduplicate CI DAG builds and Node-only coverage vs headless browser E2E suites, standardize concise workflow names, and enforce automated workflow hygiene checks via `checkWorkflowHygiene`.

## 0.23.0

### Minor Changes

- 58bcde9: **What Changed & Why It Matters:** Added cross-org/repo ProjectV2 board auto-upsert (`board-upsert`), configurable ticket-creation field + ProjectV2 membership floor (`ticket-create-validate`), consolidated deterministic publish-safety audit (`audit-publish-safety`) and validator inventory in `@build-once-spa/governance`, and reusable RFC-005 box-containment DOM probe + live-origin `version.json` SHA/HTML freshness verifier in `@build-once-spa/deploy-cli`.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#425`, `#249`, `#222`.

## 0.22.0

### Minor Changes

- 6fb10b3: Add opt-in `lint.structure.spaSrcTopology` enforcement for feature-first SPA `src/` topology (`off`/`audit`/`enforce`, configurable roots and root allowlists) with deterministic `file:line` findings for `RFC-001-SPA-SRC-TOPOLOGY` and `RFC-001-SPA-LAYER-BOUNDARIES`, wired through `lint`/`rfc-score`.
  
  Extend `RFC-001-DIRECTORY-LANDING-README` with curated docs/hub applicability, default asset/generated exclusions, reason-bearing exemptions, and per-check `off`/`audit`/`enforce`/`inherit` policy while preserving legacy boolean configuration.

## 0.21.1

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.

## 0.21.0

### Minor Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.

## 0.20.0

### Minor Changes

- 2384468: Add mechanical AST and static repository checks for RFC-001 domain type modules (`domainTypePurity`, `noEmptyTypeModules`, `noAdHocTypesFiles`, `requireTypeBarrelReExport`), runtime version floor alignment (`runtimeVersionFloor`), workflow stage DAGs (`workflowStageDag`), and curated landing READMEs (`directoryLandingReadmes`), wired into `lint.structure` and `rfc-score`.

## 0.19.2

### Patch Changes

- 080dc02: Drop `edited`, `labeled`, and `unlabeled` from `buildOnceDelivery` `on.pull_request.types` so `sync-preview` PR body edits never spawn a skipped `build-and-verify` run that shadows required GitHub Ruleset status checks.

## 0.19.1

### Patch Changes

- 37b375a: Isolate metadata-only PR events (`edited`, `labeled`, `unlabeled`) into `meta-pr-{N}` concurrency and skip `build-and-verify` + `deploy-firebase` so `sync-preview` PR body edits never cancel in-flight delivery runs.

## 0.19.0

### Minor Changes

- 1144ce3: Add `repo sync` workflow scaffolds for `rfc-compliance.yml`, `publish-packages.yml` (`reusable-npm-publish.yml`), and unified single-DAG Build-Once SPA delivery (`build-and-verify` once -> parallel Firebase Hosting & GitHub Pages artifact deploy -> `pr-policy-gate`), plus `parallel-check-scripts`, `parallel-test-scripts`, and artifact upload options on `mergeGate`.

## 0.18.0

### Minor Changes

- 7c8f446: Close RFC-001 AST lint bypasses (`selector-only-state`, `no-platform-leak`), add configurable `lint.strictHygiene` and `lint.structure` (modularity LOC, barrels, sibling shims, one-class-per-file, directory cohesion, strict `tsconfig.json`, co-located `__tests__/`), wire all new rules into `rfc-score`, add `rfcScore.allFiles` + `--all-files`, and expose mechanical vs semantic rule coverage totals in scorecards.

## 0.17.0

### Minor Changes

- 2dd90b7: Add opt-in `runInstall`, `nodeVersionFile`, and `nodeVersion` support to `reusable-ticket-sync.yml` and `repoScaffolds.workflows.ticketSync`, defaulting `gov-cli` to lockfile-backed `npm exec --no -- build-once-gov` whenever `runInstall: true` on `mergeGate` or `ticketSync`.

## 0.16.0

### Minor Changes

- 72632ac: Add the platform-independent parallel task runner CLI (`build-once-gov run-parallel`) and exported `runParallelTasks`, `resolveParallelTasks`, and `formatParallelReport` helpers supporting npm scripts, `.ts`/`.mts`/`.js`/`.mjs`/`.cjs` files, and executable scripts with `shell: false`, bounded concurrency, `--settle` / `--fail-fast`, and `SIGINT`/`SIGTERM` cleanup for Build-Once-SPA-Platform#317.

## 0.15.0

### Minor Changes

- 96d595d: Extend `aiContext.rules` in `@build-once-spa/governance` with composable `extends` base registries and consumer-injectable `patches` (`add`, `override`, `disable`) across `context sync`, `check`, and `rule resolve` (`#297`).
- 6479b7b: Add declarative `aiContext.install` configuration contract in `@build-once-spa/governance` and `build-once-agentic context install [--check|--dry-run]` CLI wrapper over `contextInstall` (`#298`).
- 3d002e0: Surface ordered subtask/stacked-PR remediation guidance, anti-compaction warning, and structured `splitPlan` metadata on `DIFF_SIZE_WARN` and `DIFF_SIZE_MAX` findings (`evaluateChangeset`).
- dbf8aeb: Reduce default PR diff-size budget thresholds by ~25% (`warnLines: 300`, `maxLines: 750`) and `spa-app` preset `warnLines` (`750` -> `560`, preserving `maxLines: 750` and explicit config overrides).
- b8f955b: Add configurable `lint.emptyDirs` (`checkEmptyDirectories`) hygiene check flagging empty authored directories during `lint` while ignoring build/cache exclusions and explicit allowlists (`#158`).
- e255471: Add configurable `lint.siblingPaths` (`checkSiblingRepoPaths`) gate banning hardcoded relative or workstation sibling-repo paths in authored scripts, configs, and workflows (`#266`).
- 22227ff: Add config-driven `repo sync|check` workflow/PR-template generator (`repoScaffolds`, including build-once split commands and closed-event preview-cleanup concurrency guards) and `check-doc-budget` Markdown word-budget CLI command.

## 0.14.0

### Minor Changes

- f28256e: Add configurable archive-coverage validation (`aiContext.coverage` / `context check-coverage` / `evaluateContextCoverage` / `formatContextCoverageReport`) with config defaults/merge, deterministic offline reports, CLI exit codes, fixture tests, docs, and changeset.
- ccc0f0f: Add configurable hook/agent-hook validation (`aiContext.hooks` / `context check-hooks` / `validateContextHooks` / `formatContextHooksReport`) with config defaults/merge, deterministic offline reports, CLI exit codes, fixture tests, docs, and changeset.

## 0.13.0

### Minor Changes

- 6cd54b4: Add configurable portable context bundle (`aiContext.bundle` + `context bundle`/`buildContextBundle`/`writeContextBundle`) and duplicate-content gate (`aiContext.duplicates` + `context check-duplicates`/`analyzeContextDuplicates`/`formatContextDuplicateReport`) with config defaults/merge, deterministic file/directory/skills rendering, symlink/ignore-pair/threshold handling, fixture tests, and docs.

## 0.12.0

### Minor Changes

- 20040b0: Add `aiContext.extends` base context pack composition: ordered base packs (`core.md`, `modules/`, environment facts) load beneath local sources with deterministic core concatenation, module/fact override precedence (local wins), duplicate/missing pack errors (`extends-missing`, `extends-duplicate`), composed budget/rule-anchor/digest handling, and `loadExtendedContextSources` export.

## 0.11.0

### Minor Changes

- 0790017: Add shared context install layout and drift engine (`contextInstall.ts`): verified harness target matrix, portable registry target, injectable path resolution, declarative file/directory/pointer drift + byte-exact comparison, optional-dir policy, dry-run and idempotent apply helpers.

## 0.10.0

### Minor Changes

- 7af4d51: Add `context rule resolve <ID>` offline resolver: registry id/one-hop alias resolution to authoritative anchored rule text, deterministic JSON/compact output, RFC manifest passthrough via pinned manifest, and exit codes 0/1/2.

## 0.9.0

### Minor Changes

- c3bb237: Add optional `aiContext.rules` rule-symbol registry schema, deterministic L0 rule digest rendering, and context validation/sync fail-closed findings (`rules-registry-*`/`rule-*`); legacy context packs without a registry remain unchanged.

## 0.8.1

### Patch Changes

- 12b32c0: Document the RFC-004 §3.3/§4.11 Pre-Execution Plan Step Summary requirement in the generated work-log/handoff template and configuration contract.

## 0.8.0

### Minor Changes

- c8f5ce5: Add configurable `workLog` setting (`false | true | { verbosity?, delimiter?, requireScriptLinks? }`) with runtime validation and default detailed baseline; `context handoff --template` honors the resolved setting.
  Use consistent `Checkpoint # - title` headings and separate completed checkpoints with a clear `---` delineator.

### Patch Changes

- 14b5a77: Add `listPreviewChannels` and quota-aware `ensurePreviewChannel` (bounded eviction of oldest closed-PR `pr-*` channels on `429 RESOURCE_EXHAUSTED`, never evicting open PRs when known or `live`), wire channel-ensure-before-upload into the reusable Firebase Hosting workflow, and add merge-triggered warning-only preview cleanup for Firebase Hosting and S3/CloudFront workflows so cleanup failures emit `::warning::` without blocking ticket completion.
  
  Require merge queues in the handoff template and governance docs to include package release/publish PRs (for example `chore(release): version packages` / `changeset-release/main`) as publish approval gates with post-publish verification.
- f4d5365: Show the visible work-log baseline (checkpoint/phase, Running commands + Why, Result/evidence, Next; completion end-state summary) in the handoff template and provenance-gate guidance/tests.
  
  Also require a clickable link to the executed script file plus a short summary for interpreter/script commands.
  
  Separate completed checkpoints with a clear --- delimiter for parseability.
  
  Publish clickable candidate PR links immediately after creation before waiting on checks.
  
  Make the detailed end-state report (PR links, changes, verification evidence/metrics, script links+summaries, merge queue/exemption, pending approvals/open tickets, unresolved gaps) the required baseline.
  Render checkpoint fields on separate lines with matching bold labels: **Running:**, **Why:** (own line, same font/label style as Running), **Result/evidence:**, and **Next:**.
  Use consistent `Checkpoint # - title` headings and separate completed checkpoints with a clear `---` delineator.

## 0.7.2

### Patch Changes

- acc1d04: Tighten the handoff `no ordered merge queue required` exemption to require a concrete rationale, reject thin exemptions, and require the queue/exemption plus gate result in the user-visible readiness report for multi-PR batches.
- 587637b: Clarify the `context handoff --template` output to require surfacing plans, provenance, checkpoints, and approval questions in the user-visible message rather than only in tool logs or files.

## 0.7.1

### Patch Changes

- d60d7dd: Fix closed-issue delivery FSM GraphQL query by removing an extra trailing brace so `closedByPullRequestsReferences` resolves merged closing PRs instead of failing with a GraphQL syntax error.

## 0.7.0

### Minor Changes

- 0d52cba: Fix delivery parity and FSM advancement for tickets closed by merged cross-repo PRs: `ticket-delivery --event pr-merged --resolve-closing-prs` resolves `closedByPullRequestsReferences` and applies the normal `pr-merged` transition (skipping not-planned/unmerged/no-active-label cases); `reconcile-ticket-status` repairs stale active labels/board status to `delivery:live-verified`/`Live Verified` and keeps closed issues closed when referenced by a merged PR, while still reopening closed active-label issues with no merged PR and adding an explanatory comment.
- 69ef426: Add one offline deterministic handoff artifact gate: pure `validateHandoffArtifacts` / `HANDOFF_ARTIFACT_TEMPLATE` exports in governance (merge-queue + method-provenance rule packs) and one existing CLI surface in agentic (`build-once-agentic context handoff --check <file> --require all|merge-queue|provenance` / `--template`). PR-body sections are context-triggered via `changesetPolicy.conditionalPrBodySections`, rendered dynamically by `render-checklist` and enforced by existing `check-changeset` only when changed files or labels match — keeping the PR template free of always-present fields.

## 0.6.0

### Minor Changes

- 2759d0e: Add backwards-compatible RFC rule lifecycle metadata, one-hop alias resolution, deterministic manifest diff/migration maps, active-reference auditing, and the `rfc-rules` CLI (`list`, `resolve`, `diff`, `validate`, `migration-map`) while preserving existing manifest scoring.

## 0.5.1

### Patch Changes

- 7d2f65d: Reinforce the RFC-004 plan/ticket-creation gate in generated project context scaffolds and multi-tool handoff prompts, with test coverage.

## 0.5.0

### Minor Changes

- cbbb082: Add configurable delivery-label ↔ issue-state ↔ ProjectV2 `Status` parity reconciliation (`reconcile-ticket-status`, `ticketSync.projectBoard`, per-owner GitHub App token candidates, `delivery-status-sync` reusable workflow mode).
- 7689fb3: Add computed `Priority Score` enforcement (`reconcile-priority-score`, `ticketSync.priorityScore`, legacy `Score` rename or field creation, cross-board ROI/Effort projection, missing-metadata reporting, advisory rank drift, scheduled/manual `priority-score-sync` workflow).

## 0.4.0

### Minor Changes

- 5cba552: Extend `audit-repo-hygiene` with optional GitHub About metadata validation (`repoHygiene.expectedHomepage`, per-repo `expectedHomepages`, and `forbiddenDescriptionTerms`) with drift findings and unit tests.
- 41b8d73: Detect effectively UI-changing dependency bumps and optional shared-workflow surface globs in `visualEvidenceCheck` (`RFC-005 §2.6`, `PM-010`). Adds additive `visualEvidence.dependencyManifestGlobs`, `uiDependencyPatterns`, and `uiWorkflowGlobs` config fields with defaults covering `package.json`/lockfile bumps of `shared-browser-client-components` and `@openwebclient/*`, while keeping non-UI dependency PRs ceremony-free.

## 0.3.0

### Minor Changes

- 017aef3: Narrow ticket exemption labels to human-applied `chore:no-ticket`/`hotfix` with required `Refs #<N>` or explicit justification evidence (`UNJUSTIFIED_TICKET_EXEMPTION`), remove the default `dependencies` label exemption (bot actors remain exempt), and make `audit-ticket-drift` flag unjustified and repeated exemptions via `repeatExemptionThreshold` instead of ignoring exemption labels by default.

## 0.2.0

### Minor Changes

- 99d8076: ### What Changed & Why It Matters
  
  Brings all six agentic control-plane pillars (`RFC-007`) to executable parity and enables seamless, privacy-safe adoption of alternative coding tools (`Freebuff`, `OpenCode`, `Claude Code`, `Codex CLI`, `Gemini CLI`, `Cursor`, `Copilot`, `Aider/Ollama`) while cutting agent token burn during verification loops:
  
  - **`@build-once-spa/agentic`:** Added top-level `build-once-agentic handoff --to <tool>` (`#60`, `RFC-006 §2.4`) with `403 PRIVACY_EGRESS_BLOCKED` fail-closed protection and deterministic Turn-1 `CONTEXT_ECHO` verification; expanded `DEFAULT_AGENT_TARGETS` from 7 to 11 tools; added decomposed focused sub-module matching in `DEFAULT_CONTEXT_PROFILES`; added empirical quota/cost advisories (`--agy-remaining-pct`) to `observe summary`; added `--compact` single-line output across commands; aligned `AGENTIC_CLI_VERSION` to `0.3.0`.
  - **`@build-once-spa/governance`:** Added delta-first `--compact` mode (`lint`, `rfc-score`, `check-changeset`, `check-pr`, `check-quality`, `coverage-gate`); added zero-dependency `<= 600`-token stdio JSON-RPC 2.0 MCP server via `build-once-gov mcp [--task-class <cls>]` (`#37`); enforced uniform `AGENTIC_KILL_SWITCH=1` (`409 Kill Switch Active`) across remote mutating commands (`ticket-delivery`, `sync-parent-issue`, `setup-app-secrets`, and MCP `ticket_delivery`).
  - **`@build-once-spa/deploy-cli` & CI:** Added `--verify-url <origin>` post-rollback SHA verification (`422` fail-closed on mismatch) to `rollback` and wired it into `reusable-firebase-hosting-deploy.yml`.
  - **Agent-Native Discovery (`#36`):** Added root `llms.txt` and truncation-proof `docs/agent-setup.md` (`End of setup file.`).

### Patch Changes

- b055f41: ### What Changed & Why
  
  - **Problem:** In `bin/cli.mjs` across `@build-once-spa/governance`, `@build-once-spa/deploy-cli`, and `@build-once-spa/npm-publisher`, setting `process.exitCode = 1` lived inside the `else if (!response.ok)` branch after `if (typeof response.rawText === 'string')`. As a result, any failing command returning `rawText` (including `--compact` and `--format markdown` failures) exited with status `0` unless an explicit `response.exitCode` was set.
  - **Fix:** Decoupled exit-code evaluation from stdout/stderr formatting (matching `@build-once-spa/agentic`) so explicit numeric `response.exitCode` takes precedence and any `!response.ok` result always exits with code `1`.
  - **Verification:** Added a subprocess CLI regression test verifying that failing `--compact` commands return exit status `1` while passing `--compact` commands return exit status `0`.
- a26cb2b: ### What Changed & Why
  
  Fixes parent Epic status drift where parent tickets remained stuck without `delivery:*` labels or in stale/unset GitHub Projects v2 columns when sub-issues progressed or completed:
  
  - **Deterministic Parent Delivery Rollup Lattice (`computeParentDeliveryRollup`):** Derives a parent Epic's `delivery:*` label, open/closed state, and ProjectV2 board column (`Verification Failed` > `Remediating` > `Live Verified` [100% complete] > `Merged (Pending Prod)` > `In Progress` [any child active/closed] > `Backlog` [0 active/closed]) from its children's states and labels, and supports direct Epic invocation as well as child-issue invocation.
  - **Automatic Child-to-Parent Cascade & Multi-Token ProjectV2 Sync:** `applyDeliveryTransitionToGithub` (`ticket-delivery`) automatically rolls up deduplicated parent Epics on every child transition (`pr-opened`, `pr-merged`, `verification-failed`, `fix-pr-opened`, `live-verified`), and `syncIssueProjectV2Status` preserves `fallbackToken` (`SYNC_TOKEN` / `GH_TOKEN`) alongside GitHub App tokens so both org boards and personal Master ProjectV2 boards stay synced while skipping no-op mutations.
  - **Multi-Repo Reconciliation & Drift Audit:** Added `sync-parent-issue --repos <o/r,...> [--reconcile-boards]` (`reconcileRepositoryTicketsAndBoards`) and `EPIC_STATUS_MISMATCH` detection in `auditTicketDrift`.
- 02b28a7: ### What Changed & Why
  
  Enforces the RFC-001 Section 10.4 deployed-preview sign-off invariant on client-side changesets so PRs touching browser/UI/SPA source files cannot merge with local-only `npm test` instructions or unreplaced preview placeholders:
  
  - **Diff-Scoped Client Preview Testing Gate (`changesetPolicy.previewTesting`):** Validates that `## Testing Instructions` includes a live deployed sandbox/ephemeral preview `https://` URL (rejecting `localhost`, `github.com`/`gist.githubusercontent.com`, and unreplaced `<...>` placeholders) plus concrete **Happy Paths** and **Sad Paths / Edge Cases** steps. Enabled in `'error'` mode for `'spa-app'`, `'warn'` mode in bare defaults, and disabled for `'backend-service'` / `'docs-only'` presets.
  - **Automated Preview Sync (`build-once-gov sync-preview` & `syncChangesetPreview`):** Upserts the idempotent `<!-- build-once-spa-preview-comment -->` sticky preview comment (with optional subpath links) and idempotently backfills `**Deployed Ephemeral Preview URL:**` inside `## Testing Instructions` across GitHub PRs and GitLab MRs.
  - **Live Diff-Scoped CI Gate:** Updated `handleCheckPr` and reusable PR merge-gate workflows to pass `--provider github-pr --repo --pr` so CI evaluates real `changedFiles` and live PR descriptions.

## 0.1.12

### Patch Changes

- a347063: ### What Changed & Why It Matters
  
  Previously, post-merge terminal workflows (`reusable-static-deploy.yml`, `pages.yml`, and `publish-packages.yml`) required manually passing hardcoded `--issues` numbers—leaving merged issues stuck in `delivery:merged-pending-prod` even after live deployment and npm publish succeeded.
  
  `@build-once-spa/governance` now ships `--from-commit <sha>` and `--pending-prod` auto-discovery on `build-once-gov ticket-delivery` (via `discoverDeliveryIssuesForGithub`), and wires terminal deploy/publish workflows to automatically advance linked issues to `delivery:live-verified` (with `--tier agentic`) or `delivery:verification-failed` on failure, exiting `0` cleanly on ticket-exempt commits.

## 0.1.11

### Patch Changes

- 7ed779f: What Changed & Why It Matters:
  - Adds the provider-agnostic 5-operation `TaskTrackerAdapter` port and canonical `WorkItemRef` (`owner/repo#42` and Jira `PROJ-123`) so teams can compose `GitHub + Jira` or `GitLab + Jira` delivery workflows before implementing Tiered Verification FSM (`D7 #56`).
  - Ships `createGitHubTaskTrackerAdapter` (Issues + Projects v2 `boardSync: true`), `createJiraTaskTrackerAdapter` (Jira Cloud REST v3 + ADF comments + `boardSync: false`), `--work-items` / `--work-item` / `--jira-url` CLI flags, dual-mode wire tests (`JIRA_LIVE_URL`), and `@deprecated` `0.2.0` sunset aliases for `IssueRef` / `IssueTrackerAdapter` / `createGitHubTrackerAdapter`.
- 5bc140d: ### What Changed & Why It Matters
  
  Previously, `delivery:live-verified` treated automated CI checks, developer walkthroughs, and dedicated QA sign-off as one undifferentiated boolean. Teams had to choose between frictionless automated closing or manual spreadsheet tracking.
  
  `@build-once-spa/governance` now ships **Delivery FSM v2** with a trust-ordered verification hierarchy (`QA > dev > agentic`), a SHA-bound idempotent **Verification Ledger** comment (`<!-- bos-verification-ledger -->`) persisted across both GitHub Issues and Jira Cloud via the 5-op `TaskTrackerAdapter`, and configurable `delivery.verification.floor` (`'agentic'` default for 100% backwards compatibility; `'dev'`, `'qa'`, or `'all'` for 3-tier pre-prod and post-prod Gold Standard gates) while strictly preserving the single-active `delivery:*` label invariant.

## 0.1.10

### Patch Changes

- 2145954: ### What Changed & Why It Matters
  
  Introduces `@build-once-spa/agentic@0.1.0` (`build-once-agentic context <init|sync|check|handoff>`) as the dedicated home for model-agnostic AI context packs and upcoming agentic orchestration (`ADR-0001`, `#58`, `#59`).
  
  - **`@build-once-spa/governance`**: Marks `build-once-gov context` and `governance/src/context` exports as `@deprecated` with a stderr notice and planned sunset in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`), keeping `0.1.x` 100% backwards-compatible.
- ee8bfbc: ### What Changed & Why It Matters
  
  Introduces the provider-agnostic `Changeset` port (`evaluateChangeset`, `ChangesetInput`, `ChangesetPolicyConfig`, `ChangesetProviderAdapter`, and `build-once-gov check-changeset`) in `@build-once-spa/governance` (`#79`) so teams on GitHub, GitLab, Jira/Linear, or local git diffs share one deterministic governance gate.
  
  - Adds wire-tested GitHub PR, GitLab MR (REST v4), and local `git diff` adapters, multi-syntax closing ticket extraction (`#123`, `owner/repo#123`, `group/sub/repo#123`, `!123`, `PROJ-123`), `.gitlab/merge_request_templates/Default.md` discovery, provider-neutral preview comments, and `@deprecated` `Pr*` / `check-pr` aliases scheduled for removal in `0.2.0`.

## 0.1.9

### Patch Changes

- 3c399ed: ## What Changed & Why It Matters
  
  Following Post-Mortem `PM-004` (`3/9` auxiliary repositories drifting on `delete_branch_on_merge=false` and missing `Protect main` rulesets), this release adds the `audit-repo-hygiene` command and exported `auditRepoHygiene` helper to `@build-once-spa/governance`.
  
  - Mechanically audits any comma-separated list of GitHub repositories for `delete_branch_on_merge === true` and an active default-branch `Protect main` ruleset (`current_user_can_bypass !== 'always'`), while gracefully recording `private-plan-hook-fallback` on GitHub Free private repositories (`HTTP 403`).

## 0.1.8

### Patch Changes

- 260571c: ## What Changed & Why It Matters
  
  Previously, `check-pr`'s `RFC-005 §2.6` visual evidence gate only checked for at least `2` hosted images across the entire Pull Request. In a multi-app monorepo (`PM-003`), a PR that modified 4 deployed websites could pass CI by attaching screenshots for only 1 site.
  
  - Extended `VisualEvidencePolicyConfig` additively with optional `surfaces` (`id`, `label`, `endpoint`, `globs`) and `sharedUiGlobs` fan-out so changing shared UI files automatically requires Before & After screenshots for every downstream deployed surface (`2 × N` hosted images plus per-surface mentions).
  - Added zero-config fallback detection when a PR modifies `>= 2` distinct `examples/<app>` or `apps/<app>` UI directories, while keeping single-surface repos 100% backwards compatible.

## 0.1.7

### Patch Changes

- 6c96cc8: Add `max-words` file-metric engine, atomic PR diff ceiling (`warnLines: 400`, `maxLines: 1000`, `chore:large-diff-approved` exemption), diff-scoped RFC-005 §2.6 UI PR visual evidence gate (`visualEvidence`), and Universal Floor + context-driven `Operational Readiness Checklist` gate and `render-checklist` CLI renderer. (`0.2.0` remains reserved for the `business-logic` alias sunset.)

## 0.1.6

### Patch Changes

- d00aebf: Add additive `aiContext` config and `build-once-gov context init|sync|check|handoff` for portable AI context (single `.ai/` source, generated vendor adapters, RFC pins from the manifest, 16,384-byte always-loaded budget, handoff ledger). Configs without `aiContext` behave identically. Version `0.2.0` stays reserved for the planned `business-logic` alias sunset.
- b38bbff: RFC-005 spec validator now accepts `SPEC-LAY-*` (layout) and `SPEC-MED-*` (media) ids, and accepts `business-logic` as a deprecated alias of `business` (sunset at 0.2.0). `rfc-score` pattern rules honor a line-scoped `// rfc-allow <RULE-ID>: <reason>` suppression (next line only; empty reason never suppresses).
