<div align="center">

# Governance: `GovernanceConfig` Schema & Preset Expansion Contract

**Complete source-verified data contract for `build-once-spa.config.ts` (`lint`, `v2.49` `lint.structure` & `coverage-gate` options, `rfcScore`, `spec/product-spec.json`, `changesetPolicy`, `ticketSync`, `delivery`, and 5 composable presets).**

[![RFC-001 §10.10](https://img.shields.io/badge/RFC--001-10.10_Data_Contract-22c55e.svg)](#governanceconfig-data-contract)
[![RFC Manifest v2.49](https://img.shields.io/badge/Manifest-v2.49_(98_Rules)-0ea5e9.svg)](#rfcscore-rfcscoreconfig)
[![Zero Black-Box Presets](https://img.shields.io/badge/Presets-5_Explicit_Overlays-6366f1.svg)](#built-in-preset-expansions)

**Jump to:** &nbsp; [**← Governance Hub**](../../packages/governance/README.md) &nbsp;·&nbsp; [**Discovery & Precedence →**](#configuration-discovery--precedence) &nbsp;·&nbsp; [**Schema Reference →**](#governanceconfig-data-contract) &nbsp;·&nbsp; [**`lint.structure` (`v2.49`) →**](#lintstructure-and-v249-checks-lintstructureconfig) &nbsp;·&nbsp; [**Presets Matrix →**](#built-in-preset-expansions) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **Plain-Language Key Terms:** **Merge Precedence** = deterministic order resolving conflicts when CLI flags, environment variables, presets, and config files set the same field · **Composition Root** = top-level config/CLI wiring modules where `process.env` reads and repo defaults are allowed to live instead of scattering into business logic · **Coverage Scope Audit** = verifying that no active behavioral directory was accidentally omitted from `coverage.includes`.

---

## Configuration Discovery & Precedence

`loadGovernanceConfig(rootDir, explicitPath?)` resolves configuration deterministically from highest to lowest priority:

1. **CLI flags** (`--min-lines`, `--ref`, `--language`, `--typing-strictness`, `--sarif-in`, `--floor`, `--no-ticket-required`)
2. **Environment variables** (`GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`, `SYNC_TOKEN`, `GITHUB_TOKEN`, `JIRA_LIVE_URL`, `GITLAB_TOKEN`, `PR_TITLE`, `PR_BODY`, `PR_AUTHOR`, `PR_HEAD_BRANCH`)
3. **Explicit `--config <path>`**
4. **Auto-discovered root file** (first match wins): `build-once-spa.config.ts` → `build-once-spa.config.mjs` → `build-once-spa.config.json` → `package.json` `"buildOnceSpa"`
5. **`presets: [...]`** applied left-to-right on top of `extends`
6. **`extends: "<path-or-pkg>"`** resolved recursively (cycles throw)
7. **Built-in `DEFAULT_GOVERNANCE_CONFIG`**

> **Array Merge Semantics:** **Union (dedupe)** appends and deduplicates child arrays; **Replace** overwrites the parent array.

---

## `GovernanceConfig` Data Contract

All TypeScript interfaces are exported from `@build-once-spa/governance` (`src/config/types/`).

### `lint` (`LintConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `lint.skipDirs` | `readonly string[]` | `['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage']` | Union (dedupe) | Directory basenames skipped during recursive lint traversal. |
| `lint.allowedCastFiles` | `readonly string[]` | `[]` | Union (dedupe) | File basenames permitted narrow DOM/adapter casts. |
| `lint.forbiddenImports` | `readonly string[]` | `[]` | Union (dedupe) | Package/module specifiers banned from `import`/`require`. |
| `lint.boundaryDirs.{platform,selectors,controllers}` | `readonly string[]` | `['platform']` / `['selectors', 'store']` / `['controllers']` | Replace | Folders allowed UA/vendor globals, nested store reads, or forbidden raw `process.env.*`. |
| `lint.readability.{maxBlockStatements,minStatementsForSpanCheck,maxBlockLines,requireExportedJsDoc}` | `number \| boolean` | `7` / `4` / `12` / `true` | Replace | RFC-001 Section 7.5 semantic blank-line phase breaks and exported contract JSDoc enforcement. |
| `lint.structure.*` | `LintStructureConfig` | `mode: 'off'` | Merge / Union | Structural modularity, `v2.49` unit-test/coverage-scope/subpath-import/composition-root/docs/handoff/visual gates (see table below & [Mechanical Checks Reference](./governance-mechanical-checks.md)). |

### `lint.structure` and `v2.49` Checks (`LintStructureConfig`)

Core structural defaults (`softMaxLoc: 150`, `hardMaxLoc: 250`, `requireBarrels: true`, `noSiblingShims: true`, `oneClassPerFile: true`, `maxFilesPerDir: 15`, `strictTsConfig: true`, `requireColocatedUnitTests: true`, `domainTypePurity: true`, `noEmptyTypeModules: true`, `noAdHocTypesFiles: true`, `requireTypeBarrelReExport: true`, `runtimeVersionFloor: true`, `workflowStageDag: true`, `directoryLandingReadmes: { enabled: true, mode: 'inherit', ... }`, `spaSrcTopology: { mode: 'off', roots: ['src'], ... }`) are documented in [Mechanical Checks Reference](./governance-mechanical-checks.md). All opt-in **`v2.49`** checks below default to `false` under `DEFAULT_STRUCTURE_CONFIG` for backwards compatibility and activate when `lint.structure.mode` is `'audit'` or `'enforce'` with the field enabled:

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `spaSrcTopology.{mode,roots,allowedRootDirs,allowedRootFiles}` *(#367)* | `StructureCheckMode` / `string[]` | `'off'`, `['src']`, canonical dir/file allowlists | Replace (`mode`/`roots`) / Union (allowlists) | Enforces feature-first SPA src layout, required entries/barrels (`RFC-001-SPA-SRC-TOPOLOGY`), and import boundaries (`RFC-001-SPA-LAYER-BOUNDARIES`). `audit` warns; `enforce` fails `lint` with `file:line` findings. |
| `dependencyDepth.{mode,packagesDir,scope,warnDepth,maxDepth,excludePackages}` *(#447)* | `DependencyDepthMode` / `string` / `number` / `string[]` | `'off'`, `'packages'`, `undefined`, `3`, `4`, `[]` | Replace (`mode`/`packagesDir`/`scope`/`warnDepth`/`maxDepth`) / Union (`excludePackages`) | Computes topological wave depth, fan-in/fan-out, critical path, and cycles across workspace packages; `warn` emits warnings above `warnDepth`, `error` fails above `maxDepth` or on cycles (`RFC-001-DEPENDENCY-DEPTH`). |
| `upwardImportDepth.{mode,maxDepth,scope,baseRef,newFiles}` *(#447)* | `EncapsulationCheckMode` / `number` / `EncapsulationCheckScope` / `string` / `string[]` | `'off'`, `2`, `'new-files'`, `'origin/main'`, `undefined` | Replace | Caps upward `../` traversal depth (`maxDepth`) across newly added (`new-files`) or all TS files via `#` subpath enforcement (`RFC-001-UPWARD-IMPORT-DEPTH`). |
| `moduleExports.{mode,maxValueExports,maxTotalExports,scope,baseRef,newFiles,excludeBarrels,excludeTypeModules,excludeTests,allowlist}` *(#447)* | `EncapsulationCheckMode` / `number` / `boolean` / `string[]` | `'off'`, `4`, `undefined`, `'new-files'`, `'origin/main'`, `true`, `true`, `true`, `[]` | Replace (scalars) / Union (`allowlist`) | Enforces a bare-minimum export ceiling (`maxValueExports`, optional `maxTotalExports`) on non-barrel, non-type modules (`RFC-001-MODULE-EXPORT-CEILING`). |
| `unusedSymbols.{mode,scope,baseRef,newFiles,checkUnusedImports,checkUnusedExports,includeTestsAsConsumers,excludeBarrels,excludeEntrypoints,allowlist}` *(#447)* | `EncapsulationCheckMode` / `boolean` / `string[]` | `'off'`, `'new-files'`, `'origin/main'`, `true`, `true`, `false`, `true`, `true`, `[]` | Replace (scalars) / Union (`allowlist`) | Flags unused imports (`RFC-001-NO-UNUSED-IMPORTS`) and exports with zero non-test consumers—including test-only exports (`RFC-001-NO-UNUSED-EXPORTS`). |
| `granularImports.{mode,scope,baseRef,newFiles,allowNamespaceFor,checkPreferSubpath,checkNoNamespaceImport,checkNoWildcardReexport,checkStrictTypeOnlyImports,checkNoSelfBarrelImport,allowlist}` *(#451)* | `EncapsulationCheckMode` / `EncapsulationCheckScope` / `string` / `boolean` / `string[]` | `'off'`, `'new-files'`, `'origin/main'`, `['node:*', 'typescript']`, all checks `true`, `[]` | Replace (scalars) / Union (`allowNamespaceFor`, `allowlist`) | Enforces narrower package `exports` subpaths (`prefer-subpath-import`), bans unallowlisted `import * as` and external `export *` mega-barrels, flags value-syntax imports used solely in type positions (`strict-type-only-imports`), and bans intra-slice self-barrel imports while preserving cross-feature barrels (`RFC-001-GRANULAR-SUBPATH-IMPORTS`). |
| `directoryLandingReadmes` *(#159)* | `boolean \| LintDirectoryLandingReadmesConfig` | `{ enabled: true, mode: 'inherit', includeDirs: ['docs','rfcs','adr','adrs','decisions'], excludeDirs: [...], exemptions: [] }` | Replace boolean / Merge object (`mode` replaces; lists/exemptions union) | Audits curated multi-entry docs/hub dirs and workspace package roots for landing `README.md`; supports default asset/generated exclusions, `{ path, reason, sunsetIssue? }` exemptions, and `mode: 'off'\|'audit'\|'enforce'\|'inherit'` (`RFC-001-DIRECTORY-LANDING-README`). |
| `requireMirroredUnitTests` | `boolean` | `false` | Replace | Requires `<dir>/__tests__/<name>.test.ts` for every non-exempt behavioral `.ts` module (`RFC-001-GRANULAR-COLOCATED-UNIT-TESTS`). |
| `coverageScopeAudit` | `boolean` | `false` | Replace | Audits active behavioral directories under `sourceRoots` to ensure none are omitted from `coverageIncludes` (`RFC-001-COVERAGE-SCOPE-COMPLETENESS`). |
| `coverageIncludes` / `coverageExcludes` | `readonly string[]` | `[]` / `[]` | Replace / Union | Globs evaluated by `auditCoverageScope` (pairs with `coverage-gate` scope completeness). |
| `coverageDocumentedExclusions` | `readonly string[]` | `[]` | Union | Explicitly documented directory/glob exclusions exempted from `coverageScopeAudit`. |
| `subpathAbsoluteImports` | `boolean` | `false` | Replace | Enforces `#` subpath imports for cross-directory imports and validates mappings against nearest `package.json#imports` (`RFC-001-SUBPATH-ABSOLUTE-IMPORTS`). |
| `maxRelativeDepth` | `number` | `1` | Replace | Maximum allowed `../` parent segments before `subpathAbsoluteImports` flags deep relative imports. |
| `forbidTsConfigPaths` | `boolean` | `true` | Replace | Forbids `compilerOptions.paths` and `compilerOptions.baseUrl` in root/package `tsconfig.json` when `subpathAbsoluteImports` is enabled. |
| `compositionRootDefaults` | `boolean` | `false` | Replace | Confines direct `process.env` reads and repo-specific default strings to composition-root/config modules (`RFC-004-COMPOSITION-ROOT-DEFAULTS`). |
| `compositionRootGlobs` / `envAllowedGlobs` | `readonly string[]` | `[]` / `[]` | Replace | Override globs for composition roots (defaults `**/config/**`, `**/defaults.ts`, `**/*.config.ts`, `**/scaffolds/defaults.ts`) and `process.env`-allowed paths (`**/cli/**`, `**/env/**`, `**/main.ts`). |
| `forbiddenRepoPatterns` | `readonly string[]` | `[]` | Union | Custom repo-slug string patterns forbidden outside `compositionRootGlobs` (defaults to canonical platform/RFC slugs when empty). |
| `livingDocsSync` | `boolean` | `false` | Replace | Verifies root/package `README.md` & `docs/**/*.md` relative links exist and public package exports/subpaths are documented (`RFC-001-LIVING-PACKAGE-DOCS-SYNC`). |
| `handoffFreshness` | `boolean` | `false` | Replace | Checks that the handoff ledger exists and was updated within `staleHandoffHours` (`RFC-006-HANDOFF-LEDGER`). |
| `handoffPath` / `staleHandoffHours` | `string` / `number` | `'HANDOFF.md'` / `48` | Replace | Relative path and maximum age in hours before `handoffFreshness` flags stale handoff state. |
| `assignAtStart` | `boolean` | `false` | Replace | Rejects hardcoded `assignees:` in `.github/ISSUE_TEMPLATE/*.{yml,yaml,md}` (`RFC-001-ASSIGN-AT-WORK-START`). |
| `clickableReferences` | `boolean` | `false` | Replace | Flags backtick-wrapped raw `http(s)://` URLs and broken relative file links in active Markdown and PR templates (`RFC-004-CLICKABLE-REFERENCE-HYGIENE`). |
| `explicitMergeQueues` | `boolean` | `false` | Replace | Validates `HANDOFF.md` / `MERGE_QUEUE.md` merge-queue artifacts have contiguous numbered linked steps or a concrete rationale exemption (`RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES`). |
| `livingVisualDocs` | `boolean` | `false` | Replace | Verifies active Markdown image targets exist on disk and validates optional `visual-manifest.json` provenance/freshness (`RFC-005-LIVING-VISUAL-DOCS`). |

### `coverage` (`CoverageConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `coverage.{minLines,minBranches,minFuncs}` | `number` | `80` / `75` / `80` | Replace | Minimum Node V8 coverage floor percentages (`0`–`100`). |
| `coverage.includes` / `coverage.excludes` | `readonly string[]` | `[]` / `['**/__tests__/**']` | Replace / Union | Globs passed to Node `--test-coverage-{include,exclude}` and audited by `coverage-gate` / `lint.structure.coverageScopeAudit`. |
| `coverage.tests` | `readonly string[]` | `[]` | Replace | Default test file paths/globs when `--tests` is omitted. |

### `rfcScore` (`RfcScoreConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `rfcScore.{rfcRepo,rfcRef,rawBaseUrl,manifestPath}` | `string` | `'bbcawodu/engineering-rfcs'` / `'v2.45'` / `'https://raw.githubusercontent.com'` / `'rules/rfc-manifest.json'` | Replace | Executable RFC manifest source coordinates (`FM-1` blocks floating refs; platform config pins `v2.48` / `v2.49` with `98` rules and `43` static mechanical checks). |
| `rfcScore.{baseRef,failUnder,warnUnder,failOnMust}` | `string \| number \| boolean` | `'origin/main'` / `85` / `95` / `true` | Replace | Diff scope base ref, blocking score floor (`422`), warning threshold, and `MUST` gate. |
| `rfcScore.{floatingRefs,fetchTimeoutMs,aiEndpoint,aiModel}` | `string[] \| number \| string` | `['main','master','head','develop']` / `5000` / GitHub Models / `'openai/gpt-4o-mini'` | Replace | Blocked floating refs, remote timeout before offline fallback (`FM-4`), and non-blocking `--ai-advisory` endpoint (`FM-2`). |

### Opt-In RFC-005 Product Spec Contract (`spec/product-spec.json`)

`runRfcScore` runs `validateProductSpecContract(rootDir)` **only when `spec/product-spec.json` exists** (`0ms` skip otherwise; `<50ms` static binding check emitting `RFC-005-PRODUCT-SPEC-CONTRACT` `MUST` penalty `15` on violations):

| Field | Type | Required | Default | Constraints & Semantics |
| :--- | :--- | :---: | :--- | :--- |
| `schemaVersion` | `'1.0'` | Yes | — | Exact literal `'1.0'`. |
| `product` / `surfaces` | `string` / `string[]` | Recommended | — | Surface name and targets (`desktop-web`, `mobile-web`, `smart-tv`, `demo`). |
| `invariants[].id` / `category` | `string` / `'visual'\|'interaction'\|'business'\|'performance'` | Yes / Rec. | — | Unique ID matching `/^SPEC-(VIS\|INT\|BIZ\|PERF)-[A-Z0-9-]+$/` aligned with `category`. |
| `invariants[].blocking` | `boolean` | No | `true` | When `false` and `testFile` is omitted, binding check is advisory. |
| `invariants[].verification.{testFile,testTag}` | `string` | Yes *(blocking)* / No | — / `id` | Repo-relative test path (traversal rejected) containing `testTag` (flat `testFile`/`testTag` shorthands accepted). |

### `changesetPolicy` (`ChangesetPolicyConfig`, deprecated alias `prPolicy` sunset `0.2.0`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `templatePaths` | `readonly string[]` | `.github/PULL_REQUEST_TEMPLATE.md`, `.gitlab/merge_request_templates/Default.md`, ... | Replace | Candidate changeset templates verified by `check-quality`. |
| `requiredTemplateSections` / `requiredPrBodySections` | `readonly string[]` | `['PR Checklist','Overview','Description','Reviewer Roles','Testing Instructions','Operational Readiness Checklist']` / last 4 | Replace | Always-required headings enforced in templates and changeset descriptions. |
| `conditionalPrBodySections` | `readonly ConditionalPrBodySectionConfig[]` | `[]` | Replace | Context-triggered PR-body sections (`section`, `changedFileGlobs?`, `labelsAny?`, `mode?`, `guidance?`) rendered by `render-checklist` and validated by `check-changeset`. |
| `previewCommentMarker` / `previewRetentionDays` | `string` / `number` | `'<!-- build-once-spa-preview-comment -->'` / `14` | Replace | Idempotent preview comment marker and retention days. |
| `conventionalTitle` | `boolean \| ConventionalTitleConfig` | `{ enabled: true, types: [...], requireScope: false }` | Merge | Conventional Commit title enforcement. |
| `diffSizeBudget.{warnLines,maxLines,exemptLabels,excludeGlobs}` | `number \| string[]` | `300` / `750` / `['chore:large-diff-approved']` / lockfiles + `dist/**` | Replace / Union | PR diff size soft warn and hard ceiling (downgraded to warn with exempt label). |
| `visualEvidence.{enabled,uiGlobs,excludeGlobs,exemptLabels,surfaces,sharedUiGlobs,dependencyManifestGlobs,uiDependencyPatterns,uiWorkflowGlobs}` | `boolean \| string[] \| Surface[]` | `true`, UI globs, `['chore:no-ui-visual-change']`, `[]`, `[]`, manifests, `['shared-browser-client-components','@openwebclient/*']`, `[]` | Replace / Union | Eff-UI-scoped RFC-005 Section 2.6 `2×N` Before & After visual evidence enforcement (`PM-003`, `PM-010`) including dependency/lockfile UI bumps and shared-workflow surface globs. |
| `previewTesting.{enabled,mode,clientGlobs,excludeGlobs,exemptLabels,requirePreviewUrl,requireHappyPath,requireSadPath}` | `boolean \| 'warn'\|'error' \| string[]` | `true`, `'warn'` (`'error'` in `'spa-app'`), client globs, `['chore:no-preview-required']`, `true`/`true`/`true` | Replace / Union | Diff-scoped RFC-001 Section 10.4 deployed sandbox preview URL + Happy/Sad Path verification gate inside `## Testing Instructions`. |
| `operationalChecklist.{enabled,mode}` | `boolean` / `'warn'\|'error'` | `true` / `'warn'` | Replace | Universal Floor (4 items) + 5 diff-scoped context domains (`render-checklist`). |
| `publishSafety.{enabled,forbiddenFiles,forbiddenContentPatterns}` | `boolean \| string[]` | `true`, `.env`/`.DS_Store`/`*.pem`/`*.key`, AWS/private-key regexes | Replace / Union | Pre-publish secret and forbidden-file scanner. |
| `ticketPolicy.{required,closingKeywords,exemptLabels,exemptActors,exemptBranches,allowCrossRepo}` | `boolean \| string[]` | `true`, `close/fix/resolve*`, `['chore:no-ticket','hotfix']`, bots, `['release/*']`, `true` | Replace / Union | Closing ticket linkage (`#N`, `owner/repo#N`, `PROJ-123`); human exemptions require `Refs #<N>` or explicit justification. |

### `repoHygiene`, `ticketSync` & `delivery`

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `repoHygiene.expectedHomepage` / `expectedHomepages` | `string` / `Record<string, string>` | `undefined` / `{}` | Replace / Shallow merge | Expected GitHub About homepage URL(s) for `audit-repo-hygiene`. |
| `repoHygiene.forbiddenDescriptionTerms` | `readonly string[]` | `[]` | Union (dedupe) | Case-insensitive stale terms rejected in GitHub About descriptions. |
| `ticketSync.{apiBaseUrl,graphqlUrl,timeoutMs}` | `string \| number` | `'https://api.github.com'` / `.../graphql` / `10000` | Replace | Tracker API endpoints and `AbortSignal` timeout. |
| `ticketSync.{autoCloseParent,idempotentProgressComment,progressCommentMarker}` | `boolean \| string` | `true` / `true` / `'<!-- bos-parent-issue-sync -->'` | Replace | Parent Epic auto-close on `100%` sub-item completion and idempotent rollup comment. |
| `ticketSync.projectBoard.{projectId,projectIds,ownerLogins}` | `string \| string[]` | `undefined` / `[]` / `[]` | Replace | Target ProjectV2 board IDs and owner logins for cross-owner token minting (flags > env > config > defaults). |
| `ticketSync.projectBoard.{statusMapping,backlogStatus,normalizeLegacyClosedIssues,enforceIssueState,parityMode}` | Map / `string` / `boolean` / `'off'\|'warn'\|'enforce'` | 5-state map / `'Backlog'` / `true` / `true` / `'enforce'` | Deep merge / Replace | `delivery:*` label → ProjectV2 Status mapping, legacy backfill, and parity exit policy (`422` in `enforce`). |
| `ticketSync.priorityScore.{mode,fieldName,roiFieldName,effortFieldName,legacyFieldNames,decimals,reportRankAdvisory}` | Mode / `string` / `string[]` / `number` / `boolean` | `'enforce'` / `'Priority Score'` / `'ROI'` / `'Effort Points'` / `['Score']` / `2` / `true` | Replace / Union | Computed `ROI / Effort Points` ProjectV2 NUMBER field reconciliation and advisory Rank drift reporting. |
| `ticketSync.driftAudit.{lookbackDays,maxOpenHoursAfterMerge,ignoreRepos,ignoreLabels,repeatExemptionThreshold}` | `number \| string[]` | `7` / `24` / `[]` / `[]` / `2` | Replace / Union | Weekly ticket drift audit thresholds and explicit exemptions. |
| `delivery.verification.{floor,preProdFloor,postProdFloor,ledgerCommentMarker}` | `VerificationFloor \| string` | `'agentic'` / inherits `floor` / `'<!-- bos-verification-ledger -->'` | Replace | Tiered verification policy (`agentic < dev < qa`). Full contract: [`../explanation/tiered-verification-delivery-fsm.md`](../explanation/tiered-verification-delivery-fsm.md). |

> **`aiContext`, `workLog`, `repoScaffolds`, and Programmatic Context Engine Contracts:** Moved losslessly to [**Portable AI Context (`aiContext`) Contract →**](./agentic-context-contract.md).

---

## Built-In Preset Expansions

| Preset Name | Exact Expanded Settings (`src/config/presets.ts`) |
| :--- | :--- |
| `'rfc-001'` | `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }`, `rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true }` |
| `'zero-framework'` | `lint: { forbiddenImports: ['react', 'vue', '@angular/core', 'svelte'] }` |
| `'spa-app'` | `lint: { skipDirs: ['dist', 'dist-lib', 'dist-legacy', 'dist-workbench'] }`, `changesetPolicy: { diffSizeBudget: { warnLines: 560 }, previewTesting: { enabled: true, mode: 'error' } }` |
| `'backend-service'` | `lint: { boundaryDirs: { controllers: ['controllers', 'handlers'] } }`, `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }`, `changesetPolicy: { previewTesting: { enabled: false } }` |
| `'docs-only'` | `coverage: { minLines: 0, minBranches: 0, minFuncs: 0 }`, `changesetPolicy: { conventionalTitle: true, ticketPolicy: { required: true }, publishSafety: { enabled: true }, previewTesting: { enabled: false } }` |

---

## Where to Go Next

- **Status:** Full `GovernanceConfig` schema (`v2.49`), `lint.structure` options, and preset expansions.
- **Next Logical Steps:** [**Portable AI Context Contract →**](./agentic-context-contract.md) &nbsp;·&nbsp; [**Mechanical Checks Reference →**](./governance-mechanical-checks.md) &nbsp;·&nbsp; [**Polyglot & BYO RFCs →**](./governance-polyglot-and-byo-rfcs.md) &nbsp;·&nbsp; [**← Governance Hub**](../../packages/governance/README.md)
