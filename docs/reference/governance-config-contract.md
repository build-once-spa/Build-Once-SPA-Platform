<div align="center">

# Governance: `GovernanceConfig` Schema & Preset Expansion Contract

**Complete source-verified data contract for `build-once-spa.config.ts` (`lint`, `coverage`, `rfcScore`, `spec/product-spec.json`, `changesetPolicy`, `ticketSync`, `delivery`, `aiContext`) and all 5 composable presets.**

[![RFC-001 §10.10](https://img.shields.io/badge/RFC--001-10.10_Data_Contract-22c55e.svg)](#governanceconfig-data-contract)
[![Zero Black-Box Presets](https://img.shields.io/badge/Presets-5_Explicit_Overlays-0ea5e9.svg)](#built-in-preset-expansions)

**Jump to:** [**← Governance Hub**](../../packages/governance/README.md) · [**Discovery & Precedence →**](#configuration-discovery--precedence) · [**Schema Reference →**](#governanceconfig-data-contract) · [**RFC-005 Product Spec →**](#opt-in-rfc-005-product-spec-contract-specproduct-specjson) · [**Presets Matrix →**](#built-in-preset-expansions)

</div>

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

All TypeScript interfaces are exported from `@build-once-spa/governance` (`src/config/types.ts`).

### `lint` (`LintConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `lint.skipDirs` | `readonly string[]` | `['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage']` | Union (dedupe) | Directory basenames skipped during recursive lint traversal. |
| `lint.allowedCastFiles` | `readonly string[]` | `[]` | Union (dedupe) | File basenames permitted narrow DOM/adapter casts. |
| `lint.forbiddenImports` | `readonly string[]` | `[]` | Union (dedupe) | Package/module specifiers banned from `import`/`require`. |
| `lint.boundaryDirs.{platform,selectors,controllers}` | `readonly string[]` | `['platform']` / `['selectors', 'store']` / `['controllers']` | Replace | Folders allowed UA/vendor globals, nested store reads, or forbidden raw `process.env.*`. |
| `lint.readability.{maxBlockStatements,minStatementsForSpanCheck,maxBlockLines,requireExportedJsDoc}` | `number \| boolean` | `7` / `4` / `12` / `true` | Replace | RFC-001 §7.5 semantic blank-line phase breaks and exported contract JSDoc enforcement. |
| `lint.structure.*` | `LintStructureConfig` | `mode: 'off'` | Merge / Union | Structural modularity (`softMaxLoc`, `requireBarrels`, `noSiblingShims`, `domainTypePurity`, `noAdHocTypesFiles`, `runtimeVersionFloor`, `workflowStageDag`, `directoryLandingReadmes`); full table in [Mechanical Checks Reference](./governance-mechanical-checks.md). |

### `coverage` (`CoverageConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `coverage.{minLines,minBranches,minFuncs}` | `number` | `80` / `75` / `80` | Replace | Minimum coverage floor percentages (`0`–`100`). |
| `coverage.includes` / `coverage.excludes` | `readonly string[]` | `[]` / `['**/__tests__/**']` | Replace / Union | Globs passed to Node `--test-coverage-{include,exclude}`. |
| `coverage.tests` | `readonly string[]` | `[]` | Replace | Default test file paths/globs when `--tests` is omitted. |

### `rfcScore` (`RfcScoreConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `rfcScore.{rfcRepo,rfcRef,rawBaseUrl,manifestPath}` | `string` | `'bbcawodu/engineering-rfcs'` / `'v2.17'` / `'https://raw.githubusercontent.com'` / `'rules/rfc-manifest.json'` | Replace | Executable RFC manifest source coordinates (`FM-1` blocks floating refs). |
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
| `conditionalPrBodySections` | `readonly ConditionalPrBodySectionConfig[]` | `[]` | Replace | Context-triggered PR-body sections (`section`, `changedFileGlobs?`, `labelsAny?`, `mode?`, `guidance?`) rendered by `render-checklist` and validated by `check-changeset` only when matching context applies. |
| `previewCommentMarker` / `previewRetentionDays` | `string` / `number` | `'<!-- build-once-spa-preview-comment -->'` / `14` | Replace | Idempotent preview comment marker and retention days. |
| `conventionalTitle` | `boolean \| ConventionalTitleConfig` | `{ enabled: true, types: ['feat','fix','refactor','docs','chore','ci','test','perf','build','revert'], requireScope: false }` | Merge | Conventional Commit title enforcement. |
| `diffSizeBudget.{warnLines,maxLines,exemptLabels,excludeGlobs}` | `number \| string[]` | `300` / `750` / `['chore:large-diff-approved']` / lockfiles + `dist/**` | Replace / Union | PR diff size soft warn and hard ceiling (downgraded to warn with exempt label). |
| `visualEvidence.{enabled,uiGlobs,excludeGlobs,exemptLabels,surfaces,sharedUiGlobs,dependencyManifestGlobs,uiDependencyPatterns,uiWorkflowGlobs}` | `boolean \| string[] \| Surface[]` | `true`, UI globs, `['chore:no-ui-visual-change']`, `[]`, `[]`, `['**/package.json','**/package-lock.json','**/npm-shrinkwrap.json']`, `['shared-browser-client-components','@openwebclient/*']`, `[]` | Replace / Union | Eff-UI-scoped RFC-005 §2.6 `2×N` Before & After visual evidence enforcement (`PM-003`, `PM-010`) including dependency/lockfile UI/player package bumps and optional shared-workflow surface globs. |
| `previewTesting.{enabled,mode,clientGlobs,excludeGlobs,exemptLabels,requirePreviewUrl,requireHappyPath,requireSadPath}` | `boolean \| 'warn'\|'error' \| string[]` | `true`, `'warn'` (`'error'` in `'spa-app'`), client globs, `['chore:no-preview-required']`, `true`/`true`/`true` | Replace / Union | Diff-scoped RFC-001 §10.4 deployed sandbox preview URL + Happy/Sad Path verification gate inside `## Testing Instructions` (`No deployed preview: <reason>` escape hatch). |
| `operationalChecklist.{enabled,mode}` | `boolean` / `'warn'\|'error'` | `true` / `'warn'` | Replace | Universal Floor (4 items) + 5 diff-scoped context domains (`render-checklist`). |
| `publishSafety.{enabled,forbiddenFiles,forbiddenContentPatterns}` | `boolean \| string[]` | `true`, `.env`/`.DS_Store`/`*.pem`/`*.key`, AWS/private-key regexes | Replace / Union | Pre-publish secret and forbidden-file scanner. |
| `ticketPolicy.{required,closingKeywords,exemptLabels,exemptActors,exemptBranches,allowCrossRepo}` | `boolean \| string[]` | `true`, `close/fix/resolve*`, `['chore:no-ticket','hotfix']`, bots, `['release/*']`, `true` | Replace / Union | Closing ticket linkage (`#N`, `owner/repo#N`, `PROJ-123`); `chore:no-ticket`/`hotfix` are human-applied narrow exemptions requiring `Refs #<N>` or an explicit `Exemption justification:`/`Hotfix justification:` line (`dependencies` is bot-actor-only). |

### `repoHygiene` (`RepoHygieneConfig`) & `ticketSync` (`TicketSyncConfig`) / `delivery` (`DeliveryConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `repoHygiene.expectedHomepage` | `string \| undefined` | `undefined` | Replace | Optional expected GitHub About homepage URL for single-repo `audit-repo-hygiene` checks (trailing slash/case normalized). |
| `repoHygiene.expectedHomepages` | `Readonly<Record<string, string>>` | `{}` | Shallow merge | Optional per-repository `owner/repo -> homepage` expectations for multi-repo audits. |
| `repoHygiene.forbiddenDescriptionTerms` | `readonly string[]` | `[]` | Union (dedupe) | Optional case-insensitive provider-specific/stale terms rejected in GitHub About `description` values. |
| `ticketSync.{apiBaseUrl,graphqlUrl,timeoutMs}` | `string \| number` | `'https://api.github.com'` / `.../graphql` / `10000` | Replace | Tracker API endpoints and `AbortSignal` timeout. |
| `ticketSync.{autoCloseParent,idempotentProgressComment,progressCommentMarker}` | `boolean \| string` | `true` / `true` / `'<!-- bos-parent-issue-sync -->'` | Replace | Parent Epic auto-close on `100%` sub-item completion and idempotent rollup comment. |
| `ticketSync.projectBoard.{projectId,projectIds,ownerLogins}` | `string \| string[]` | `undefined` / `[]` / `[]` | Replace | Target ProjectV2 board IDs (legacy `projectId` + multi-board `projectIds`, deduped) and owner logins used to mint per-owner GitHub App installation tokens for cross-owner board writes. Resolution precedence: `--project-ids`/`--owners` flags > `GOV_PROJECT_IDS`/`GOV_PROJECT_OWNERS` env > config > defaults. |
| `ticketSync.projectBoard.{statusMapping,backlogStatus}` | `Partial<Record<DeliveryState,string>> \| string` | canonical 5-state map (`In Progress`, `Merged (Pending Prod)`, `Verification Failed`, `Remediating`, `Live Verified`) / `'Backlog'` | Deep merge / Replace | Configurable `delivery:*` label → ProjectV2 Status column mapping and open pre-delivery column. |
| `ticketSync.projectBoard.{normalizeLegacyClosedIssues,enforceIssueState,parityMode}` | `boolean \| 'off'\|'warn'\|'enforce'` | `true` / `true` / `'enforce'` | Replace | Backfill `delivery:live-verified` on closed unlabeled legacy tickets, keep non-terminal FSM states open and live-verified closed, and control `reconcile-ticket-status` exit behavior on drift (`422` in `enforce`). |
| `ticketSync.priorityScore.{mode,fieldName,roiFieldName,effortFieldName}` | `'off'\|'warn'\|'enforce' \| string` | `'enforce'` / `'Priority Score'` / `'ROI'` / `'Effort Points'` | Replace | Computed Priority Score enforcement mode, managed NUMBER field name, and canonical source field names. |
| `ticketSync.priorityScore.{legacyFieldNames,decimals,reportRankAdvisory}` | `string[] \| number \| boolean` | `['Score']` / `2` / `true` | Union (dedupe) / Replace | Legacy NUMBER field names renamed to `Priority Score` (preserving IDs/values), rounding decimals, and advisory default-order rank reporting. Resolution precedence: `--project-ids`/`--owners` flags > `GOV_PROJECT_IDS`/`GOV_PROJECT_OWNERS` env > config > defaults. |
| `ticketSync.driftAudit.{lookbackDays,maxOpenHoursAfterMerge,ignoreRepos,ignoreLabels,repeatExemptionThreshold}` | `number \| string[]` | `7` / `24` / `[]` / `[]` / `2` | Replace / Union | Weekly ticket drift audit thresholds, explicit label ignores, and repeated-exemption threshold. |
| `delivery.verification.{floor,preProdFloor,postProdFloor,ledgerCommentMarker}` | `VerificationFloor \| string` | `'agentic'` / inherits `floor` / `'<!-- bos-verification-ledger -->'` | Replace | Tiered verification policy (`agentic < dev < qa`, Gold Standard `'all'`/`'qa'`). Full contract: [`../explanation/tiered-verification-delivery-fsm.md`](../explanation/tiered-verification-delivery-fsm.md). |

### `workLog` (`false | true | WorkLogConfig`)

| Field | Type | Default | Precedence | Contract |
| :--- | :--- | :--- | :--- | :--- |
| `workLog` | `false \| true \| WorkLogConfig` | `true` (detailed, `---`, script links) | Replace/merge | Disjoint setting: `false` disables verbose work-log template baseline; `true` enables defaults; object enables with thin overrides. Plain object only; unknown keys/invalid types throw `Invalid workLog config`. Core provenance/merge-queue gates remain; the RFC-004 §3.3/§4.11 Pre-Execution Plan Step Summary line remains in the template even when `false`. |
| `workLog.verbosity` | `'concise' \| 'detailed'` | `'detailed'` | Merge | Detail level of the handoff template end-state/checkpoint guidance. |
| `workLog.delimiter` | `string` | `'---'` | Merge | Delimiter instruction between completed checkpoints; empty string omits it. |
| `workLog.requireScriptLinks` | `boolean` | `true` | Merge | Whether template requires clickable executed-script link + summary. |

### `aiContext` (`AiContextConfig`)

Single `.ai/` source generating vendor adapters (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, etc.) with `16,384 B` always-loaded budget and manifest RFC pins (canonical CLI: `@build-once-spa/agentic`, deprecated shim `build-once-gov context` sunset `0.2.0`). Background: [`../explanation/ai-context-portability.md`](../explanation/ai-context-portability.md).

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `aiContext.{sourceDir,coreFile,modulesDir,environmentFile}` | `string` | `'.ai'` / `'core.md'` / `'modules'` / `'modules/environment.md'` | Replace | Single-source layout (`L0` core, indexed modules, dated `L3` env facts). |
| `aiContext.extends` | `readonly string[]` | `[]` | Replace | Ordered base context pack directories (relative to repo root, e.g. installed package asset dir, or absolute) layered beneath local sources. Each pack uses the same `coreFile`/`modulesDir`/`environmentFile` layout. Composition: base cores concatenated in listed order then local; modules/facts merged with later sources overriding earlier (`local` wins), modules sorted by name; duplicate extends entries and missing packs/core files are `extends-missing`/`extends-duplicate` errors (fail closed, no `context sync` writes); budget applies to composed output; RFC pin and rule registry/digest behavior unchanged. |
| `aiContext.targets` | `readonly { kind, path }[]` | `[{ kind: 'agents-md', path: 'AGENTS.md' }]` | Replace | Generated adapters (`agents-md \| gemini-md \| claude-md \| copilot-instructions \| cursor-rules \| portable-profile \| custom`). |
| `aiContext.budgets.alwaysLoadedBytes` | `number` | `16384` | Replace | Maximum always-loaded bytes per rendered adapter. |
| `aiContext.rfc.{manifestPath,ref}` | `string \| undefined` | `undefined` / `rfcScore.rfcRef` | Replace | Manifest source for generated RFC version pins. |
| `aiContext.handoff.{path,repos,staleEnvDays}` | `string \| string[] \| number` | `'.ai/handoff.md'` / `[]` / `30` | Replace | Volatile `L4` ledger path, tracked repos, and stale-fact warning threshold. |
| `aiContext.rules.registryPath` | `string \| undefined` | `undefined` (disabled) | Replace | Optional rule-symbol registry JSON path (`id`, `scope`, `tier`, `title`, `cues[]`, `module`, `anchor`, optional one-hop `aliases[]`); configuring it enables the digest unless explicitly disabled. |
| `aiContext.rules.scope` | `'global' \| 'workspace'` | `'global'` | Replace | Registry rule scope rendered into this adapter pack's digest. |
| `aiContext.rules.digest.enabled` | `boolean` | `false` default; `true` when `registryPath` set | Replace | Render deterministic `Rule digest (scope; resolve before acting)` section (ordered MUST→SHOULD, id asc) with resolution contract; omitted when no scoped non-verbatim rules exist. |
| `aiContext.rules.digest.verbatimIds` | `readonly string[]` | `[]` | Replace | Registered IDs kept verbatim in core and excluded from the generated digest; unknown IDs fail `context check` (`rule-verbatim-unknown`). |
| `aiContext.bundle` | `{ output?, header?, title?, sections[] }` | `null` (disabled); enabled defaults `dist/portable-knowledge.md`, generated comment header, title `Portable AI Context Bundle` | Replace | Declarative portable bundle sections (`kind: 'file' \| 'directory' \| 'skills'`, `path`, optional `heading`, `headingTemplate` with `{name}`/`{path}`/`{file}`, `recursive`, `extensions`, `stripFrontMatter`). `context bundle` writes deterministic output (`--dry-run` reports without writes); `/Users/<user>` and `C:\\Users\\<user>` path segments are sanitized to `~`, secrets/remaining absolute paths abort (`unsafe-output`), missing sources abort (`source-missing`). Exit `0` ok · `1` source-missing/unsafe-output · `2` bundle config missing/empty. |
| `aiContext.duplicates` | `{ roots[], extensions?, minWords?, jaccardThreshold?, ignorePairs?, followSymlinks? }` | `null` (disabled); enabled defaults `extensions: ['.md']`, `minWords: 12`, `jaccardThreshold: 0.85`, `ignorePairs: []`, `followSymlinks: false` | Replace | Duplicate-content gate over configured roots: front matter/code fences/headings and lines below `minWords` are skipped; reports active exact and near (token Jaccard `>= jaccardThreshold`) pairs with stable file/line order and `ignorePairs` exceptions; symlink dirs/files skipped unless `followSymlinks` (cycle-safe). `context check-duplicates` exits `0` clean · `1` duplicate findings · `2` missing/empty/invalid config (`minWords >= 1`, threshold `0..1`). |
| `aiContext.coverage` | `{ sourceDirs[], sourceExtensions?, archives[{name,file,coreFile?,catalogFile?}], equivalencePath?, tasks?, provenance? }` | `null` (disabled); enabled default `sourceExtensions: ['.md']` | Replace | Archive-coverage gate (`context check-coverage`): normalizes archive list leads + bold MUST markers, strips hand-typed pin deltas, maps via equivalence JSON, checks source corpus + optional core/catalog first-4-word indexing, optional TASKS headings coverage, and provenance `covered/added → path#fragment` rows with configurable external prefixes/root. Deterministic offline exit `0` clean · `1` missing structure/leads/fragments · `2` missing/empty config. |
| `aiContext.hooks` | `{ git?: { hooksPath, files[] }, agents?: [{ harness, specFile, scriptRoot?, expectedNames[], requiredMatcher?, requiredType?, scriptPaths? }] }` | `null` (disabled); agent defaults `scriptRoot: '.'`, `scriptPaths: {}` | Replace | Hook validation gate (`context check-hooks`): git hooks existence/executable + active `core.hooksPath`; agent hook spec JSON/expected names/events/required matcher & type/script existence, non-empty, and `scriptPaths` stale-path checks. Deterministic offline/CI exit `0` clean · `1` hook problems · `2` missing/empty config. |

**Rule registry validation (`context check` / `context sync`):** `rules-registry-missing`, `rules-registry-invalid`, `rule-duplicate-id`, `rule-duplicate-alias`, `rule-invalid-field`, `rule-anchor-missing` (requires `<!-- rule:<anchor> -->` marker in the module), `rule-verbatim-unknown`; any error fails `context sync` closed (no adapters written) and returns exit `1`.

**Extends validation (`context check` / `context sync`):** `extends-missing` (pack dir missing or no `coreFile`), `extends-duplicate` (same resolved pack listed twice); any error fails `context sync` closed with no adapter writes and fails `context check`. Composed modules participate in rule anchor validation and digest rendering; duplicate module names are resolved by precedence (later extends, then local).

**Rule resolver (`context rule resolve <ID>`):** resolves registry ids/aliases to authoritative anchored module text offline (`--compact` one-line; `--json` structured `{requestedId, canonicalId, source, rule, text, warning?}`); `RFC-*` ids resolve via pinned RFC manifest. Exit codes: `0` resolved, `1` unknown/dangling/invalid registry, `2` usage/config error (missing id or `registryPath` unconfigured).

### `repoScaffolds` (`RepoScaffoldsConfig`)

Deterministic workflow and PR template generation (`build-once-gov repo sync|check`).

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `repoScaffolds.workflows.mergeGate.{runInstall,govCli,nodeVersionFile,nodeVersion}` | `boolean \| string` | `undefined` | When `runInstall: true` and `govCli` is omitted, defaults `gov-cli` to lockfile-backed `npm exec --no -- build-once-gov`; otherwise defaults to `npx --yes @build-once-spa/governance@...`. |
| `repoScaffolds.workflows.ticketSync.{runInstall,nodeVersionFile,nodeVersion,govCli}` | `boolean \| string` | `undefined` | Opts `ticket-sync.yml` into `reusable-ticket-sync.yml` checkout + `npm ci` (`working-directory: github.workspace`) and defaults `gov-cli` to `npm exec --no -- build-once-gov` when `runInstall: true`; omitted/`false` preserves zero-checkout `runner.temp` execution. |

### Portable Bundle & Duplicate Gate Exports (`contextBundle.ts`, `contextDuplicates.ts`)

| Export | Contract |
| :--- | :--- |
| `buildContextBundle(rootDir, settings)` | Pure deterministic render from configured sections (`file`, recursive/non-recursive `directory`, `skills` children with `SKILL.md`); strips front matter by default; sanitizes workstation user paths; throws `ContextBundleError` (`source-missing` / `unsafe-output`). |
| `writeContextBundle(rootDir, settings, { dryRun? })` | Builds then writes configured output (or reports `written: false` on dry-run); returns `{ outputPath, written, output, bytes, entries, sections }`. |
| `analyzeContextDuplicates(rootDir, settings)` | Read-only deterministic exact/near duplicate scan (`{ ok, scannedFiles, items, exact, near, ignored, jaccardThreshold, pairs }`) with symlink policy, ignore pairs, minWords and threshold validation. |
| `formatContextDuplicateReport(report, { verbose? })` | Stable summary line `duplicates: files=… items=… exact=… near(>=…)=… ignored=…`; `verbose` appends per-pair file/line/similarity/text details. |

### Coverage Validation Exports (`contextCoverage.ts`)

| Export | Contract |
| :--- | :--- |
| `evaluateContextCoverage(rootDir, settings)` | Offline deterministic lossless-coverage report `{ ok, checked, missing, problems }` over configured archive/source dirs, equivalence map, core/catalog indexing, TASKS headings, and provenance targets/fragments. |
| `formatContextCoverageReport(report)` | Emits problem lines + `coverage: <N> items checked, missing=<M>`. |

### Hook Validation Exports (`contextHooks.ts`)

| Export | Contract |
| :--- | :--- |
| `validateContextHooks(rootDir, settings, options?)` | Validates configured git hooks (path/executable/active) and agent hook targets (spec JSON/schema, expected names, matcher/type, script references, stale/empty checks); injectable `readGitHooksPath` for offline tests; returns `{ ok, checked, problems }`. |
| `formatContextHooksReport(report)` | Emits problem lines + `hooks: <N> checks, problems=<M>`. |

### Context Install Engine Exports (`contextInstall.ts`)

| Export | Contract |
| :--- | :--- |
| `CONTEXT_HARNESS_INSTALL_TARGETS` | Verified matrix of supported harness targets: `opencode` (`~/.config/opencode/AGENTS.md`), `codex` (`~/.codex/AGENTS.md`), `gemini` (`~/.gemini/GEMINI.md`), `claude` (`~/.claude/CLAUDE.md`, optional dir), plus explicit workspace-only `cursor` (`.cursor/rules/core.mdc`) and `copilot` (`.github/copilot-instructions.md`). |
| `CONTEXT_REGISTRY_INSTALL_TARGET` | Portable installed registry path `~/.config/ai-context/rules/registry.json` (global-scope convention). |
| `resolveHarnessInstallTarget(harness, { homeDir, workspaceDir })` | Returns absolute target path + optionalDir/scope from injectable roots; deterministic, no filesystem reads. |
| `resolveRegistryInstallPath({ homeDir, workspaceDir })` | Resolves the portable registry install path. |
| `computeContextInstallDrift({ files, directories?, pointers? })` | Read-only deterministic drift for file copies (optional-dir skip), recursive directory sync, pointers; kinds `canonical-source-missing`, `missing-installed-file`, `stale-installed-file`, `missing-directory-file`, `stale-directory-file`, `missing-pointer`, `stale-pointer`; byte-exact comparisons. |
| `applyContextInstallPlan(plan, { dryRun?, log? })` | Applies plan (copies/syncs/writes), skips unchanged files, supports dry-run logging only, idempotent; returns `{ actions, written, skipped }`. |

---

## Built-In Preset Expansions

| Preset Name | Exact Expanded Settings (`src/config/presets.ts`) |
| :--- | :--- |
| `'rfc-001'` | `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }`, `rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true }` |
| `'zero-framework'` | `lint: { forbiddenImports: ['react', 'vue', '@angular/core', 'svelte'] }` |
| `'spa-app'` | `lint: { skipDirs: ['dist', 'dist-lib', 'dist-legacy', 'dist-workbench'] }`, `changesetPolicy: { diffSizeBudget: { warnLines: 560 }, previewTesting: { enabled: true, mode: 'error' } }` *(560 is ~25% down from 750: `750 × 0.75 = 562.5 → 560`)* |
| `'backend-service'` | `lint: { boundaryDirs: { controllers: ['controllers', 'handlers'] } }`, `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }`, `changesetPolicy: { previewTesting: { enabled: false } }` |
| `'docs-only'` | `coverage: { minLines: 0, minBranches: 0, minFuncs: 0 }`, `changesetPolicy: { conventionalTitle: true, ticketPolicy: { required: true }, publishSafety: { enabled: true }, previewTesting: { enabled: false } }` |

---

## Where to Go Next

- Governance hub & CLI quickstart: [`../../packages/governance/README.md`](../../packages/governance/README.md)
- Polyglot `[0, 1]` typing topology & BYO RFCs: [`./governance-polyglot-and-byo-rfcs.md`](./governance-polyglot-and-byo-rfcs.md)
- Provider ports: [`./changeset-provider-port.md`](./changeset-provider-port.md) · [`./task-tracker-provider-port.md`](./task-tracker-provider-port.md) · [`../explanation/tiered-verification-delivery-fsm.md`](../explanation/tiered-verification-delivery-fsm.md)
