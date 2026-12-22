<div align="center">

# `@build-once-spa/governance`

**CI-agnostic engineering governance CLI & programmatic API: parameterized `.ts`/`.mjs`/`.json`/`package.json` config, composable presets, RFC-001/004 AST linting, coverage floors, executable RFC scoring, PR/publish-safety gates, and vendor-neutral issue-tracker sync.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-brightgreen.svg)](../../.nvmrc)

**Jump to:** [**Quickstart →**](#quickstart) · [**Polyglot `[0, 1]` Typing Topology & SARIF →**](#polyglot-language-runtime-matrix-continuous-0-1-typing-topology--sarif-210) · [**Bring Your Own RFCs →**](#bring-your-own-rfcs-swapping-out-rfc-docs) · [**Config Discovery & Precedence →**](#configuration-discovery--precedence) · [**Full Schema Reference →**](#governanceconfig-data-contract) · [**RFC-005 Opt-In Product Spec →**](#opt-in-rfc-005-product-spec-contract-specproduct-specjson) · [**5-State Delivery FSM →**](#deterministic-5-state-ticket-delivery-lifecycle-fsm-ticket-delivery) · [**Presets Matrix →**](#built-in-preset-expansions) · [**CLI Reference →**](#cli-commands-flags--env-vars) · [**Adapter Contract →**](#issuetrackeradapter-contract) · [**Portable AI Context →**](#aicontext-aicontextconfig)

</div>

---

## Problem Solved

Copying 200+ lines of GitHub Actions YAML, inline `node -e` PR checks, and hardcoded repo-specific lint allowlists across every repository creates silent policy drift (`20/21` PRs merging without auto-linked tickets) and high cross-repo maintenance overhead (`~180 eng-hrs/yr` at 30-repo scale).

`@build-once-spa/governance` is **authored in maximum-strict TypeScript** (consumable by both plain JavaScript and strict TypeScript apps), with zero SPA, browser, or AWS dependencies—and **configurably governs repositories across a continuous `[0, 1]` typing topology** from dynamic/legacy to maximum-strict across **Web (TS/JS), Python, C#/ASP.NET, and C++** (plus external **SARIF 2.1.0** ingestion from `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, `cppcheck`, and `eslint`).

---

## Polyglot `(language, runtime)` Matrix, Continuous `[0, 1]` Typing Topology & SARIF 2.1.0

> **Plain-English Analogy (High-Schooler Intuition First):** Traditional linters act like an **all-or-nothing light switch**: either you turn strict mode OFF for an entire legacy repo, or you turn it ON and get buried under 4,000 errors overnight. A **Continuous `[0, 1]` Typing Topology** acts like a **dimmer switch per room**: legacy folders (`src/legacy/**`) stay calm at `0.25`, new/modified files automatically ratchet up to `newCodeFloor: 0.80`, and `previewHorizon: 0.15` prints non-blocking lookahead warnings showing which rules will turn on at the next dial notch. Pair it with **`--sarif-in`** ("Static Analysis Results Interchange Format" — a universal report card JSON standard spoken by `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, `cppcheck`, and `eslint`) to unify polyglot CI under one `0–100` scorecard.

### Supported `(language, runtime)` Matrix (`target`)

| `target.language` | Default `target.runtime` | Supported `target.runtime` Values | Native Built-In Monotone Rules (`tau in (0, 1]`) |
| :--- | :--- | :--- | :--- |
| **`typescript`** *(default)* | `browser-modern` | `browser-modern`, `browser-es2017-tv`, `node-esm`, `react`, `vue`, `angular`, `multi-framework-migration` | `eval` (`0.10`), empty `catch` (`0.20`), `@ts-nocheck` (`0.35`), exported untyped `fn` (`0.55`), `: any`/`as any` (`0.70`), `as unknown as` (`0.85`), `@ts-ignore`/`@ts-expect-error` (`0.95`) |
| **`javascript`** | `browser-modern` | `browser-modern`, `node-esm`, `legacy-mixed` | `eval`/`new Function` (`0.10`), empty `catch` (`0.20`), `@ts-nocheck` (`0.35`) |
| **`python`** | `cpython-3.12` | `cpython-3.12`, `pypy`, `django-web`, `fastapi`, `data-ml-pipeline`, `uv-ruff-strict` | `eval`/`exec`/`pickle.loads` (`0.15`), bare `except:` (`0.35`), untyped public `def` (`0.65`), `# type: ignore` (`0.90`) |
| **`csharp-aspnet`** | `dotnet-webapi` | `dotnet-webapi`, `nservicebus-worker`, `legacy-mvc` | empty `catch (Exception) {}` (`0.15`), raw SQL concat (`0.25`), `.Result`/`.Wait()` (`0.50`), `async void` (`0.65`), `public dynamic` (`0.85`) |
| **`cpp`** | `native-desktop` | `native-desktop`, `game-recomp`, `embedded` | `gets`/`strcpy`/`sprintf` (`0.10`), silent `catch (...) {}` (`0.25`), `#pragma warning(disable:...)` (`0.60`), `// TODO`/`// STUB` (`0.80`) |

### `typingStrictness` & `--sarif-in` Data Contract

| Field / Flag | Type | Default | Semantics |
| :--- | :--- | :--- | :--- |
| `target.language` / `--language` | `TargetLanguage` | `'typescript'` | Selects active polyglot rule subset (`typescript \| javascript \| python \| csharp-aspnet \| cpp`). |
| `target.runtime` / `--runtime` | `TargetRuntime` | Per-language default | Validated against `SUPPORTED_RUNTIMES_BY_LANGUAGE[language]` (mismatches fail fast with `400`). |
| `typingStrictness` / `--typing-strictness` | `number \| 'permissive' \| 'gradual' \| 'strict' \| TypingTopologySpec` | `1.0` (`'strict'`) | Scalar in `[0, 1]`, alias (`0.0` / `0.5` / `1.0`), or spatial zone topology. Rules with `tau <= effectiveLevel` block (`MUST`). |
| `typingStrictness.zones[]` | `{ match: string; level: number }[]` | `[]` | Most-specific glob wins per file (e.g., `src/legacy/**` at `0.25`, `src/legacy/payments/**` at `0.90`). |
| `typingStrictness.newCodeFloor` | `number` (`[0, 1]`) | `0` | Ratchet applied to changed PR files: `effectiveLevel = Math.max(zoneLevel, newCodeFloor)`. |
| `typingStrictness.previewHorizon` | `number` (`[0, 1]`) | `0` | Emits non-blocking `[Lookahead Preview]` `SHOULD` warnings (`penalty: 0`) for rules in `(effectiveLevel, effectiveLevel + previewHorizon]`. |
| `sarifIn` / `--sarif-in <paths>` | `readonly string[]` | `[]` | Ingests one or more external **SARIF 2.1.0** files (`mypy`, `pyright`, `ruff`, Roslyn `/p:ErrorLog`, `clang-tidy`, `cppcheck`, `eslint`) directly into `runRfcScore` (`error` → `MUST`, `warning` → `SHOULD`, `note` → `MAY`). |

```ts
import { defineGovernanceConfig } from '@build-once-spa/governance';

export default defineGovernanceConfig({
  target: { language: 'python', runtime: 'fastapi' },
  typingStrictness: {
    default: 0.5,
    zones: [
      { match: 'legacy/**', level: 0.2 },
      { match: 'services/billing/**', level: 0.95 },
    ],
    newCodeFloor: 0.75,
    previewHorizon: 0.15,
  },
});
```

---

## Quickstart

```bash
npm install -D @build-once-spa/governance
npx build-once-gov --help
```

Create `build-once-spa.config.ts` at your repository root (or `.mjs`, `.json`, or `"buildOnceSpa"` inside `package.json`):

```ts
import { defineGovernanceConfig } from '@build-once-spa/governance';

export default defineGovernanceConfig({
  presets: ['rfc-001', 'zero-framework'],
  lint: { allowedCastFiles: ['domUtils.ts'] },
  prPolicy: { conventionalTitle: true, diffSizeBudget: { warnLines: 600 } },
});
```

---

## Configuration Discovery & Precedence

`loadGovernanceConfig(rootDir, explicitPath?)` loads configuration deterministically. Higher layers override lower layers:

1. **CLI flags** (e.g., `--min-lines 90`, `--ref v2.17`, `--language python`, `--typing-strictness 0.7`, `--sarif-in mypy.sarif`, `--no-ticket-required`)
2. **Environment variables** (`GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`, `SYNC_TOKEN`, `GITHUB_TOKEN`, `PR_TITLE`, `PR_BODY`, `PR_AUTHOR`, `PR_HEAD_BRANCH`)
3. **Explicit `--config <path>`** (if passed on the CLI)
4. **Auto-discovered root config file** (first match wins):
   1. `build-once-spa.config.ts` *(default-export object or sync/async factory function)*
   2. `build-once-spa.config.mjs` *(default-export object or sync/async factory function)*
   3. `build-once-spa.config.json`
   4. `package.json` under `"buildOnceSpa": { ... }`
5. **`presets: [...]`** applied left-to-right on top of `extends`
6. **`extends: "<relative-or-package-path>"`** resolved recursively (circular `extends` throws an error)
7. **Built-in `DEFAULT_GOVERNANCE_CONFIG`**

> [!NOTE]
> **Array Merge Semantics:** In the schema tables below, **Union (dedupe)** means your array values are appended to the base/preset array and deduplicated; **Replace** means your array replaces the base/preset array completely.

---

## `GovernanceConfig` Data Contract

All TypeScript interfaces are exported directly from `@build-once-spa/governance` (`src/config/types.ts`).

### Top-Level Fields (`GovernanceConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `extends` | `string` | `undefined` | Recursive | Relative path (e.g. `./base.config.ts`) or module specifier for a parent config. Throws on cycles. |
| `presets` | `readonly GovernancePresetName[]` | `['rfc-001']` | Union (dedupe) | Ordered preset IDs: `'rfc-001' \| 'zero-framework' \| 'spa-app' \| 'backend-service' \| 'docs-only'`. |
| `target` | `TargetSpec` | `{ language: 'typescript', runtime: 'browser-modern' }` | Merge | Polyglot target language & validated runtime profile. |
| `typingStrictness` | `TypingStrictnessInput` | `1.0` | Replace | Continuous `[0, 1]` strictness dial, alias (`permissive \| gradual \| strict`), or spatial `TypingTopologySpec`. |
| `lint` | `LintConfig` | `DEFAULT_LINT_CONFIG` | Deep merge | RFC-001/004 AST linter, boundary folders, forbidden imports, and §7.5 readability rules. |
| `coverage` | `CoverageConfig` | `80 / 75 / 80` | Deep merge | Native Node test-runner coverage floors and test/file globs. |
| `rfcScore` | `RfcScoreConfig` | `bbcawodu/engineering-rfcs@v2.17` | Deep merge | Executable RFC manifest coordinates, thresholds, and optional non-blocking AI advisory. |
| `prPolicy` | `PrPolicyConfig` | `DEFAULT_PR_POLICY` | Deep merge | PR template, body sections, Conventional Commit titles, diff budgets, publish safety, and ticket linkage. |
| `ticketSync` | `TicketSyncConfig` | `DEFAULT_TICKET_SYNC_POLICY` | Deep merge | Issue tracker API coordinates, parent Epic rollup, Projects v2 sync, and weekly drift audit. |
| `aiContext` | `AiContextConfig` | `DEFAULT_AI_CONTEXT_CONFIG` | Deep merge | Portable AI context pack (`context init\|sync\|check\|handoff`). Additive: configs without it behave identically. |

### `lint` (`LintConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `lint.skipDirs` | `readonly string[]` | `['node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage']` | Union (dedupe) | Directory basenames skipped during recursive lint traversal. |
| `lint.allowedCastFiles` | `readonly string[]` | `[]` | Union (dedupe) | File basenames permitted to contain narrow low-level DOM/adapter casts. |
| `lint.forbiddenImports` | `readonly string[]` | `[]` | Union (dedupe) | Exact package/module specifiers banned from `import` / `require` statements. |
| `lint.boundaryDirs.platform` | `readonly string[]` | `['platform']` | Replace | Folder names allowed to read `navigator.userAgent` / OEM vendor globals. |
| `lint.boundaryDirs.selectors` | `readonly string[]` | `['selectors', 'store']` | Replace | Folder names allowed to read nested `store.getState().*` state directly. |
| `lint.boundaryDirs.controllers` | `readonly string[]` | `['controllers']` | Replace | Folder names forbidden from reading `process.env.*` directly (use DI config). |
| `lint.readability.maxBlockStatements` | `number` | `7` | Replace | Maximum consecutive executable statements before requiring a blank-line phase break (RFC-001 §7.5). |
| `lint.readability.minStatementsForSpanCheck` | `number` | `4` | Replace | Minimum statements in a block before `maxBlockLines` span checking activates. |
| `lint.readability.maxBlockLines` | `number` | `12` | Replace | Maximum line span for a single unbroken executable block. |
| `lint.readability.requireExportedJsDoc` | `boolean` | `true` | Replace | Requires intent-level JSDoc on exported `interface`, object `type`, and object-literal `const` declarations. |

### `coverage` (`CoverageConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `coverage.minLines` | `number` | `80` | Replace | Minimum required line coverage percentage (`0`–`100`). |
| `coverage.minBranches` | `number` | `75` | Replace | Minimum required branch coverage percentage (`0`–`100`). |
| `coverage.minFuncs` | `number` | `80` | Replace | Minimum required function coverage percentage (`0`–`100`). |
| `coverage.includes` | `readonly string[]` | `[]` | Replace | Glob patterns passed to Node `--test-coverage-include`. |
| `coverage.excludes` | `readonly string[]` | `['**/__tests__/**']` | Union (dedupe) | Glob patterns passed to Node `--test-coverage-exclude`. |
| `coverage.tests` | `readonly string[]` | `[]` | Replace | Default test file paths/globs run when `--tests` is omitted on the CLI. |

### `rfcScore` (`RfcScoreConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `rfcScore.rfcRepo` | `string` | `'bbcawodu/engineering-rfcs'` | Replace | GitHub `owner/repo` hosting the compiled `rfc-manifest.json`. |
| `rfcScore.rfcRef` | `string` | `'v2.17'` | Replace | Pinned Git tag or commit SHA (floating branches like `main` are rejected in hard-gate mode unless `--allow-floating-ref` is passed). |
| `rfcScore.rawBaseUrl` | `string` | `'https://raw.githubusercontent.com'` | Replace | Base URL for raw manifest fetches (override for GitHub Enterprise / internal mirrors). |
| `rfcScore.manifestPath` | `string` | `'rules/rfc-manifest.json'` | Replace | Path inside `rfcRepo` to the compiled JSON rule manifest. |
| `rfcScore.baseRef` | `string` | `'origin/main'` | Replace | Git diff base ref used to scope evaluation to changed files (unless `--all` is set). |
| `rfcScore.failUnder` | `number` | `85` | Replace | Score threshold below which `rfc-score` exits non-zero (`422`). |
| `rfcScore.warnUnder` | `number` | `95` | Replace | Score threshold below which `rfc-score` reports `WARN` status while still passing `>= failUnder`. |
| `rfcScore.failOnMust` | `boolean` | `true` | Replace | When `true`, any Tier 1 `MUST` violation fails the gate regardless of total score. |
| `rfcScore.floatingRefs` | `readonly string[]` | `['main', 'master', 'head', 'develop']` | Replace | Case-insensitive ref names blocked as floating refs under `FM-1`. |
| `rfcScore.fetchTimeoutMs` | `number` | `5000` | Replace | Remote manifest fetch timeout in milliseconds before falling back to bundled offline manifest (`FM-4`). |
| `rfcScore.aiEndpoint` | `string` | `'https://models.github.ai/inference/chat/completions'` | Replace | Optional OpenAI-compatible endpoint used only when `--ai-advisory` is passed (strictly non-blocking, `FM-2`). |
| `rfcScore.aiModel` | `string` | `'openai/gpt-4o-mini'` | Replace | Model identifier sent to `aiEndpoint` during `--ai-advisory` runs. |

### Opt-In RFC-005 Product Spec Contract (`spec/product-spec.json`)

`runRfcScore` automatically runs `validateProductSpecContract(rootDir)` **only when `spec/product-spec.json` exists** at the repository root:

- **Zero-Cost Skip (`0ms`):** Pure libraries, CLIs, backend APIs, and IaC repositories without `spec/product-spec.json` are skipped immediately (`skipped: true, ok: true`) with zero warnings or config required.
- **Fast Static Binding Validation (`<50ms` when present):** Verifies valid JSON, `schemaVersion: "1.0"`, unique `SPEC-(VIS|INT|BIZ|PERF)-*` IDs (aligned with `category` if present), and for every blocking invariant (`blocking !== false`) confirms `verification.testFile` (or shorthand `testFile`) exists inside `rootDir` and contains `verification.testTag` (or `testTag`, defaulting to `id`).
- **Failure Behavior:** Any schema or missing-binding violation emits a deterministic `RFC-005-PRODUCT-SPEC-CONTRACT` (`MUST`, penalty `15`) finding in `runRfcScore` (exiting `422` unless `--warn-only` is set).

| Field | Type | Required | Default | Constraints & Semantics |
| :--- | :--- | :---: | :--- | :--- |
| `schemaVersion` | `'1.0'` | Yes | — | Exact literal `'1.0'`. |
| `product` | `string` | Recommended | — | Human-readable product/demo surface name. |
| `surfaces` | `readonly string[]` | Recommended | — | Target surfaces (`desktop-web`, `mobile-web`, `smart-tv`, `demo`). |
| `invariants[].id` | `string` | Yes | — | Unique ID matching `/^SPEC-(VIS\|INT\|BIZ\|PERF)-[A-Z0-9-]+$/`. |
| `invariants[].category` | `'visual' \| 'interaction' \| 'business' \| 'performance'` | Recommended | — | Must match the `id` prefix when provided. |
| `invariants[].blocking` | `boolean` | No | `true` | When `false` and `testFile` is omitted, binding verification is advisory/skipped. |
| `invariants[].verification.testFile` | `string` | Yes *(when blocking)* | — | Repo-relative path to the test file enforcing this invariant (path traversal rejected; flat `testFile` shorthand also accepted). |
| `invariants[].verification.testTag` | `string` | No | `invariants[].id` | Substring verified inside `testFile` (e.g., `SPEC-VIS-001`; flat `testTag` shorthand also accepted). |

### `prPolicy` (`PrPolicyConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `prPolicy.templatePaths` | `readonly string[]` | `['.github/PULL_REQUEST_TEMPLATE.md', '.github/pull_request_template.md']` | Replace | Candidate PR template paths verified by `check-quality`. |
| `prPolicy.requiredTemplateSections` | `readonly string[]` | `['PR Checklist', 'Overview', 'Description', 'Reviewer Roles', 'Testing Instructions', 'Operational Readiness Checklist']` | Replace | Markdown headings required inside the repository PR template. |
| `prPolicy.requiredPrBodySections` | `readonly string[]` | `['Overview', 'Description', 'Testing Instructions', 'Operational Readiness Checklist']` | Replace | Markdown headings required inside every Pull Request description. |
| `prPolicy.previewCommentMarker` | `string` | `'<!-- build-once-spa-preview-comment -->'` | Replace | HTML marker for idempotent PR preview comment updates. |
| `prPolicy.previewRetentionDays` | `number` | `14` | Replace | Default preview lifecycle retention days metadata. |
| `prPolicy.conventionalTitle` | `boolean \| ConventionalTitleConfig` | `{ enabled: true, types: ['feat','fix','refactor','docs','chore','ci','test','perf','build','revert'], requireScope: false }` | Merge | Pass `false` to disable, or configure `enabled`, allowed `types[]`, and `requireScope`. |
| `prPolicy.diffSizeBudget.warnLines` | `number` | `400` | Replace | Non-blocking warning threshold for changed lines. |
| `prPolicy.diffSizeBudget.maxLines` | `number \| undefined` | `1000` | Replace | Hard ceiling for PR diff lines (downgraded to `DIFF_SIZE_WARN` when an exempt label is present). |
| `prPolicy.diffSizeBudget.exemptLabels` | `readonly string[]` | `['chore:large-diff-approved']` | Union (dedupe) | Labels that downgrade `DIFF_SIZE_MAX` to a non-blocking `DIFF_SIZE_WARN`. |
| `prPolicy.diffSizeBudget.excludeGlobs` | `readonly string[]` | `['**/package-lock.json', '**/pnpm-lock.yaml', '**/yarn.lock', '**/Cargo.lock', '**/__baselines__/**', '**/dist/**', '**/dist-lib/**', '**/dist-packages/**']` | Union (dedupe) | Lockfiles, dist outputs, and baselines excluded from diff size accounting. |
| `prPolicy.visualEvidence.enabled` | `boolean` | `true` | Replace | Enables diff-scoped RFC-005 §2.6 Before & After Visual Evidence checks on UI PRs (non-UI PRs are automatically exempt). |
| `prPolicy.visualEvidence.uiGlobs` | `readonly string[]` | `['**/*.css', '**/index.html', '**/*Styles.ts', '**/*Render*.ts', 'src/views/**', 'src/components/**', 'packages/ui-*/**', 'workbench/**', 'examples/*/src/**']` | Replace | File globs identifying UI diffs that require visual evidence (`>= 2` hosted `https://` images, `No visual change: <reason>`, or exempt label). |
| `prPolicy.visualEvidence.excludeGlobs` | `readonly string[]` | `['**/*.test.ts', '**/__tests__/**', 'tests/**', '**/*.md']` | Union (dedupe) | Test and doc globs excluded from triggering visual evidence checks. |
| `prPolicy.visualEvidence.exemptLabels` | `readonly string[]` | `['chore:no-ui-visual-change']` | Union (dedupe) | Labels bypassing the UI visual evidence requirement. |
| `prPolicy.visualEvidence.surfaces` | `readonly VisualEvidenceSurfaceConfig[]` | `[]` | Replace | Named deployed endpoints/apps (`{ id, label?, endpoint?, globs }`) enforcing `2 × N` Before & After images and per-surface mentions whenever multiple surfaces are affected (`PM-003`). |
| `prPolicy.visualEvidence.sharedUiGlobs` | `readonly string[]` | `[]` | Union (dedupe) | Shared UI globs (e.g. `['examples/shared/**']`) whose modification fans out to mark every configured `surfaces` entry affected. |
| `prPolicy.operationalChecklist.enabled` | `boolean` | `true` | Replace | Enables Universal Floor (4 items) + 5 diff-scoped context domains inside `## Operational Readiness Checklist`. |
| `prPolicy.operationalChecklist.mode` | `'warn' \| 'error'` | `'warn'` | Replace | Severity emitted when required floor or context-domain checklist items are missing (`'error'` for strict enforcement). |
| `prPolicy.publishSafety.enabled` | `boolean` | `true` | Replace | Enables pre-publish secret and forbidden-file scanning. |
| `prPolicy.publishSafety.forbiddenFiles` | `readonly string[]` | `['**/.env', '**/.env.*', '**/.DS_Store', '**/*.pem', '**/*.key']` | Union (dedupe) | File globs rejected if tracked or modified. |
| `prPolicy.publishSafety.forbiddenContentPatterns` | `readonly string[]` | `['AKIA[0-9A-Z]{16}', '-----BEGIN (?:RSA \|EC \|OPENSSH )?PRIVATE KEY-----']` | Union (dedupe) | Regex strings rejected if matched in scanned content. |
| `prPolicy.ticketPolicy.required` | `boolean` | `true` | Replace | Requires a closing ticket reference (`Closes #N` / `Closes owner/repo#N`) unless exempt. |
| `prPolicy.ticketPolicy.closingKeywords` | `readonly string[]` | `['close','closes','closed','fix','fixes','fixed','resolve','resolves','resolved']` | Replace | Case-insensitive keywords recognized as valid closing links (`Refs #N` is intentionally excluded). |
| `prPolicy.ticketPolicy.exemptLabels` | `readonly string[]` | `['chore:no-ticket', 'hotfix', 'dependencies']` | Union (dedupe) | PR labels that bypass `ticketPolicy.required`. |
| `prPolicy.ticketPolicy.exemptActors` | `readonly string[]` | `['dependabot[bot]', 'renovate[bot]', 'github-actions[bot]']` | Union (dedupe) | Bot/automation authors exempt from ticket linkage. |
| `prPolicy.ticketPolicy.exemptBranches` | `readonly string[]` | `['release/*']` | Union (dedupe) | Head branch glob prefixes exempt from ticket linkage. |
| `prPolicy.ticketPolicy.allowCrossRepo` | `boolean` | `true` | Replace | Permits `Closes owner/other-repo#123` cross-repository ticket references. |

### `ticketSync` (`TicketSyncConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `ticketSync.apiBaseUrl` | `string` | `'https://api.github.com'` | Replace | REST API root URL (override for GitHub Enterprise Server). |
| `ticketSync.graphqlUrl` | `string` | `'https://api.github.com/graphql'` | Replace | GraphQL endpoint used for sub-issue hierarchy and Projects v2 queries. |
| `ticketSync.timeoutMs` | `number` | `10000` | Replace | Per-request `AbortSignal` HTTP timeout in milliseconds. |
| `ticketSync.autoCloseParent` | `boolean` | `true` | Replace | Automatically closes a parent Epic when `100%` of its child sub-issues are closed. |
| `ticketSync.idempotentProgressComment` | `boolean` | `true` | Replace | Updates one marked rollup comment in place instead of spamming duplicate comments. |
| `ticketSync.progressCommentMarker` | `string` | `'<!-- bos-parent-issue-sync -->'` | Replace | Hidden HTML marker used to locate and update the rollup comment. |
| `ticketSync.projectBoard` | `ProjectBoardSyncConfig \| undefined` | `undefined` | Shallow merge | Optional GitHub Projects v2 coordinates: `projectId`, `statusFieldId`, `inProgressOptionId`, `inReviewOptionId`, `doneOptionId`. |
| `ticketSync.driftAudit.lookbackDays` | `number` | `7` | Replace | Rolling window (days) scanned for unlinked merged PRs. |
| `ticketSync.driftAudit.maxOpenHoursAfterMerge` | `number` | `24` | Replace | Grace window (hours) before an open issue with a merged linked PR flags `OPEN_ISSUE_WITH_MERGED_PR`. |
| `ticketSync.driftAudit.ignoreRepos` | `readonly string[]` | `[]` | Union (dedupe) | `owner/repo` slugs skipped during org-wide drift audits. |
| `ticketSync.driftAudit.ignoreLabels` | `readonly string[]` | `['chore:no-ticket', 'hotfix', 'dependencies']` | Union (dedupe) | PR/issue labels excluded from drift anomaly reporting. |

### `aiContext` (`AiContextConfig`)

**1. Purpose.** Keep one source of AI agent instructions in `.ai/` and generate every vendor adapter (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, ...) from it, with RFC versions pinned from the manifest and a hard size budget on the always-loaded layer. Problem-first background and measured numbers: [AI context portability](../../docs/ai-context-portability.md).

**2. Schema.**

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `aiContext.sourceDir` | `string` | `'.ai'` | Replace | Directory holding the single source. |
| `aiContext.coreFile` | `string` | `'core.md'` | Replace | Always-loaded core (L0), relative to `sourceDir`. |
| `aiContext.modulesDir` | `string` | `'modules'` | Replace | On-demand modules; each needs a one-line `description:` front matter, indexed into L0. |
| `aiContext.environmentFile` | `string` | `'modules/environment.md'` | Replace | Dated environment facts, one bullet each with `(verifiedAt: YYYY-MM-DD)`. |
| `aiContext.targets` | `readonly { kind, path }[]` | `[{ kind: 'agents-md', path: 'AGENTS.md' }]` | Replace | Adapters to generate. `kind`: `agents-md \| gemini-md \| claude-md \| copilot-instructions \| cursor-rules \| portable-profile \| custom`. Absolute paths allowed (exempt from the local-path rule). |
| `aiContext.budgets.alwaysLoadedBytes` | `number` | `16384` | Replace | Maximum bytes of a rendered adapter; `16385` fails. |
| `aiContext.rfc.manifestPath` | `string \| undefined` | `undefined` | Replace | Local path or URL of the RFC manifest used for pins (same loader and offline fallback as `rfcScore`). |
| `aiContext.rfc.ref` | `string \| undefined` | `rfcScore.rfcRef` | Replace | Manifest tag used when no `manifestPath` is given. |
| `aiContext.handoff.path` | `string` | `'.ai/handoff.md'` | Replace | Ledger location (L4, gitignored, never in L0). |
| `aiContext.handoff.repos` | `readonly string[]` | `[]` | Replace | `owner/repo` slugs whose open PRs are listed via `gh`. |
| `aiContext.handoff.staleEnvDays` | `number` | `30` | Replace | Environment facts older than this produce a warning, never a failure. |

**3. Example.**

```ts
export default defineGovernanceConfig({
  aiContext: {
    targets: [
      { kind: 'agents-md', path: 'AGENTS.md' },
      { kind: 'claude-md', path: 'CLAUDE.md' },
      { kind: 'gemini-md', path: 'GEMINI.md' },
    ],
  },
});
```

**4. Behavior and exit codes.** `build-once-gov context init|sync|check|handoff` accepts `--root`, `--config`, `--dry-run`, `--report` (per-layer bytes and estimated tokens, bytes / 4, labelled an estimate), `--json`, `--force` (init), and `--notes <file>` (handoff). Exit `0` ok (warnings allowed), `1` findings, `2` usage or config error. `check` reports `adapter-missing`, `adapter-drift`, `budget-exceeded`, `pin-missing`, `pin-stale`, `hand-typed-pin`, `absolute-path`, `secret-like`, `source-missing` (errors) and `stale-env-fact` (warning).

**5. Where not to use it.** A single small hand-written `AGENTS.md` does not need a generator; leave `aiContext` unset and nothing changes.

---

## Bring Your Own RFCs (Swapping Out RFC Docs)

`@build-once-spa/governance` never hardcodes you to `bbcawodu/engineering-rfcs`. `loadRfcManifest` (`src/rfc/rfcManifestLoader.ts`) resolves your executable rule manifest in deterministic precedence order (`--rfc-source` / `RFC_SOURCE` > `--rfc-repo` / `RFC_REPO` + `--ref` / `RFC_REF` > `build-once-spa.config.ts` > `DEFAULT_RFC_SOURCE_CONFIG`) with built-in offline fallback (`FM-4`) and immutable-ref enforcement (`FM-1`).

### 4 Supported RFC Injection Modes

#### Mode 1 — Custom Public or Org GitHub Repository (`build-once-spa.config.ts`)

Point `rfcScore.rfcRepo` and a pinned immutable tag/SHA (`rfcRef`) to your own company's RFC repository:

```ts
import { defineGovernanceConfig } from '@build-once-spa/governance';

export default defineGovernanceConfig({
  presets: ['rfc-001', 'spa-app'],
  rfcScore: {
    rfcRepo: 'acme-corp/engineering-rfcs',
    rfcRef: 'v1.4.0',
    manifestPath: 'rules/rfc-manifest.json',
    failUnder: 90,
    warnUnder: 95,
  },
});
```

#### Mode 2 — Private GitHub Enterprise / Internal Artifact Mirror (`rawBaseUrl` + `manifestPath`)

Override `rawBaseUrl` (or pass `--raw-base-url` + `--manifest-path`) to fetch manifests from GitHub Enterprise Server, GitLab Raw, Artifactory, or an internal S3/CDN mirror:

```bash
npx build-once-gov rfc-score \
  --root . \
  --rfc-repo platform-eng/architecture-rfcs \
  --ref v3.2.0 \
  --raw-base-url https://git.corp.internal/raw \
  --manifest-path standards/rfc-manifest.json \
  --strict-remote
```

#### Mode 3 — Local Repo File or Air-Gapped CI (`--rfc-source` / `RFC_SOURCE`)

For air-gapped networks, monorepo-embedded standards, or iterating on new rules before tagging a release, pass a local relative/absolute path (or direct `https://` URL) via `--rfc-source` or the `RFC_SOURCE` environment variable (zero network calls made when pointing to a local file):

```bash
# CLI flag (repo-relative path)
npx build-once-gov rfc-score --root . --rfc-source ./org-rfcs/rfc-manifest.json --base origin/main

# Or via environment variable (works identically in air-gapped CI runners)
RFC_SOURCE=./org-rfcs/rfc-manifest.json npx build-once-gov rfc-score --root . --base origin/main
```

#### Mode 4 — Reusable GitHub Actions Workflow (`reusable-rfc-compliance.yml`)

Inject your organization's RFC repository and pinned tag once in your caller workflow:

```yaml
jobs:
  rfc-compliance:
    uses: build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-rfc-compliance.yml@main
    with:
      rfc-repo: acme-corp/engineering-rfcs
      rfc-ref: v1.4.0
      fail-under: 85
      warn-under: 95
```

### `rfc-manifest.json` Schema Data Contract

Source-verified against `RfcManifest`, `RfcManifestThresholds`, and `RfcRuleSpec` (`src/rfc/rfcScoreTypes.ts`), `loadRfcManifest` (`src/rfc/rfcManifestLoader.ts`), and `runRfcScore` (`src/rfc/rfcScoreEngine.ts`):

#### Top-Level Manifest Fields (`RfcManifest`)

| Field | Type | Required | Default *(when omitted)* | Semantics |
| :--- | :--- | :---: | :--- | :--- |
| `schemaVersion` | `string` | No | `'1.0'` | Schema contract version string. |
| `version` | `string` | No | `'unknown'` | Human-readable manifest release tag (e.g. `'v2.17'`), stamped into PR scorecards and SARIF reports. |
| `name` | `string` | No | `'Custom RFC Manifest'` | Display name of your organization's RFC suite. |
| `description` | `string` | No | `undefined` | Optional summary of included RFC documents. |
| `homepage` | `string` | No | `undefined` | Optional link to your internal RFC portal or repository. |
| `defaultThresholds.failUnder` | `number` | No | `85` | Default score (`0–100`) below which `rfc-score` fails (`exit 422`); overridable via CLI/config. |
| `defaultThresholds.warnUnder` | `number` | No | `95` | Default score below which `rfc-score` reports `warn` status while still passing `>= failUnder`. |
| `defaultThresholds.failOnMust` | `boolean` | No | `true` | When `true`, any deterministic `tier: 'MUST'` violation fails the gate regardless of score. |
| `rules` | `readonly RfcRuleSpec[]` | **Yes** | — | Required non-empty array of executable rules (loader throws if missing or not an array). |

#### Per-Rule Fields (`rules[]` — `RfcRuleSpec`)

| Field | Type | Required | Description & Exact Allowed Values |
| :--- | :--- | :---: | :--- |
| `id` | `string` | **Yes** | Unique rule identifier reported in SARIF & scorecards (e.g. `ACME-001-NO-ANY`). |
| `rfc` | `string` | **Yes** | Parent RFC grouping key used for the scorecard breakdown (e.g. `RFC-001`, `ACME-SEC-01`). |
| `section` | `string` | **Yes** | Clause/section label displayed alongside findings (e.g. `§10.4`, `Section 3.2`). |
| `title` | `string` | **Yes** | Concise rule title printed in pattern findings and SARIF rule metadata. |
| `docUrl` | `string` | **Yes** | Direct link to the governing RFC clause rendered in PR scorecard comments. |
| `tier` | `'MUST' \| 'SHOULD' \| 'MAY'` | **Yes** | RFC 2119 severity. Deterministic `MUST` rules set `blocking: true` unless `--warn-only` is passed. |
| `weight` | `number` | **Yes** | Score penalty points subtracted per triggered rule (bounded per-rule in `computeDeterministicPenalty`). |
| `appliesTo` | `readonly string[]` | **Yes** | Glob patterns (`**`, `*`, `?`) scoping which changed files the rule evaluates (e.g. `['src/**/*.ts']`). |
| `exclude` | `readonly string[]` | No | Optional glob patterns excluded from `appliesTo` (e.g. `['**/*.d.ts', '**/__tests__/**']`). |
| `engine` | `'ast' \| 'file-metric' \| 'pattern' \| 'graph' \| 'semantic'` | **Yes** | Evaluation engine: deterministic (`ast`, `file-metric`, `pattern`, `graph`) or strictly non-blocking advisory (`semantic`, runs only with `--ai-advisory`, `FM-2`). |
| `astRule` | `string` | When `engine: 'ast'` | Exact built-in AST rule key mapped by `classifyAstViolation`: `'no-any'`, `'no-ts-suppression'`, `'no-double-cast'`, `'no-platform-leak'`, `'selector-only-state'`, `'no-empty-catch'`, `'no-controller-env'`, `'semantic-readability'`. |
| `metric` | `'max-loc' \| 'max-words'` | When `engine: 'file-metric'` | File metric evaluated against `threshold` (line count or whitespace-delimited word count). |
| `threshold` | `number` | When `engine: 'file-metric'` | Maximum allowed lines of code (`max-loc`) or words (`max-words`) before emitting a finding. |
| `pattern` | `string` | When `engine: 'pattern'` | JavaScript RegExp source compiled with `'gm'` flags and tested line-by-line (e.g. banning `TODO: implement` or wildcard IAM). |
| `graphRule` | `'no-cycles'` | When `engine: 'graph'` | Enforces strictly acyclic module and workspace package dependency graphs (DAG). |
| `rubric` | `string` | When `engine: 'semantic'` | Advisory review prompt evaluated only when `--ai-advisory` is enabled (never blocks merge, `0` score penalty). |
| `why` | `string` | **Yes** | Plain-language rationale explaining the failure mode prevented by this rule. |
| `fixSuggestion` | `string` | **Yes** | Concrete actionable remediation printed in PR comments and SARIF annotations. |

#### Minimal Custom `org-rfcs/rfc-manifest.json` Example

```json
{
  "schemaVersion": "1.0",
  "version": "v1.0.0",
  "name": "Acme Engineering Standards",
  "defaultThresholds": { "failUnder": 85, "warnUnder": 95, "failOnMust": true },
  "rules": [
    {
      "id": "ACME-001-NO-ANY",
      "rfc": "ACME-001",
      "section": "Section 2.1",
      "title": "Forbid explicit TypeScript any",
      "docUrl": "https://git.corp.internal/acme/rfcs/blob/v1.0.0/acme-001.md#21",
      "tier": "MUST",
      "weight": 15,
      "appliesTo": ["src/**/*.ts"],
      "exclude": ["**/*.d.ts", "**/__tests__/**"],
      "engine": "ast",
      "astRule": "no-any",
      "why": "Explicit any disables compile-time contract validation.",
      "fixSuggestion": "Use unknown plus a runtime type guard or an explicit interface."
    },
    {
      "id": "ACME-002-NO-CONSOLE-LOG",
      "rfc": "ACME-002",
      "section": "Section 4.3",
      "title": "Forbid raw console.log in production services",
      "docUrl": "https://git.corp.internal/acme/rfcs/blob/v1.0.0/acme-002.md#43",
      "tier": "SHOULD",
      "weight": 5,
      "appliesTo": ["src/**/*.ts"],
      "exclude": ["**/__tests__/**"],
      "engine": "pattern",
      "pattern": "\\bconsole\\.log\\s*\\(",
      "why": "Unstructured console.log bypasses JSON correlation IDs and log severity filtering.",
      "fixSuggestion": "Route logs through the injected structured logger."
    }
  ]
}
```

---

## Built-In Preset Expansions

Presets are plain `GovernanceConfig` overlays (`src/config/presets.ts`) merged in declared order before your repo overrides:

| Preset Name | Exact Expanded Settings |
| :--- | :--- |
| `'rfc-001'` | `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }`, `rfcScore: { failUnder: 85, warnUnder: 95, failOnMust: true }` |
| `'zero-framework'` | `lint: { forbiddenImports: ['react', 'vue', '@angular/core', 'svelte'] }` |
| `'spa-app'` | `lint: { skipDirs: ['dist', 'dist-lib', 'dist-legacy', 'dist-workbench'] }`, `prPolicy: { diffSizeBudget: { warnLines: 750 } }` |
| `'backend-service'` | `lint: { boundaryDirs: { controllers: ['controllers', 'handlers'] } }`, `coverage: { minLines: 80, minBranches: 75, minFuncs: 80 }` |
| `'docs-only'` | `coverage: { minLines: 0, minBranches: 0, minFuncs: 0 }`, `prPolicy: { conventionalTitle: true, ticketPolicy: { required: true }, publishSafety: { enabled: true } }` |

---

## CLI Commands, Flags & Env Vars

Every `build-once-gov <command>` accepts `--root <dir>` (defaults to `process.cwd()`) and `--config <path>` (explicit config file override). All commands return structured JSON (or Markdown when `--format markdown` is specified) and exit with code `0` on `200`, or non-zero on `400` (missing/invalid flag or config error), `404` (unknown command), or `422` (policy/gate violation).

| Command | Flags (`--flag <value>` / boolean) | Defaults & Env Fallbacks |
| :--- | :--- | :--- |
| `lint` | `--root`, `--config`, `--no-frameworks` | Merges `config.lint`; `--no-frameworks` adds React/Vue/Angular/Svelte import bans. |
| `coverage-gate` | `--root`, `--config`, `--tests <csv>` *(required unless set in config)*, `--min-lines <n>`, `--min-branches <n>`, `--min-funcs <n>`, `--include <csv>`, `--exclude <csv>` | Defaults to `config.coverage` (`80`/`75`/`80`). |
| `rfc-score` | `--root`, `--config`, `--rfc-source <path-or-url>`, `--rfc-repo <owner/repo>`, `--ref <tag-or-sha>`, `--raw-base-url <url>`, `--manifest-path <path>`, `--base <git-ref>`, `--all`, `--language <lang>`, `--runtime <rt>`, `--typing-strictness <0..1\|alias>`, `--sarif-in <csv-paths>`, `--fail-under <n>`, `--warn-under <n>`, `--warn-only`, `--allow-floating-ref`, `--strict-remote`, `--ai-advisory`, `--ai-endpoint <url>`, `--ai-model <id>`, `--format <json\|markdown>`, `--markdown-out <file>`, `--sarif-out <file>` | Defaults to `config.rfcScore`, `config.target`, and `config.typingStrictness`. `--format` defaults to `json`. |
| `check-quality` | `--root`, `--config` | Verifies `prPolicy.templatePaths` contain all `prPolicy.requiredTemplateSections`. |
| `check-pr` | **Remote mode:** `--repo <owner/repo>`, `--pr <num>`, `--token <tok>`, `--app-id <id>`, `--api-base-url <url>`<br>**Local mode:** `--title <str>`, `--body <str>`, `--body-file <path>`, `--author <user>`, `--head-branch <name>`, `--labels <csv>`<br>**Shared:** `--root`, `--config`, `--no-ticket-required` | Local env fallbacks: `PR_TITLE`, `PR_BODY`, `PR_AUTHOR`, `PR_HEAD_BRANCH`. Auth precedence: `--token` → `GOV_APP_ID` + `GOV_APP_PRIVATE_KEY` → `SYNC_TOKEN` → `GITHUB_TOKEN`. |
| `render-checklist` | `--root`, `--config`, `--files <csv>`, `--base <git-ref>`, `--format <markdown\|json>` | Renders the 4-item Universal Floor + triggered Context Extensions (`ui-surface`, `edge-or-routing`, `smart-tv-or-player`, `cloud-iam-or-backend`, `published-package-or-config`). Defaults to `git diff --name-only <base>...HEAD` and `--format markdown`. |
| `sync-parent-issue` | `--repo <owner/repo>` *(required)*, `--issue <num>` *(required)*, `--dry-run`, `--token`, `--app-id`, `--api-base-url`, `--root`, `--config` | Uses same tracker auth precedence as `check-pr`. |
| `audit-ticket-drift` | `--repos <owner/repo,...>` *(required)*, `--lookback-days <n>`, `--format <json\|markdown>`, `--token`, `--app-id`, `--api-base-url`, `--root`, `--config` | Exits `422` when any `DriftAnomaly` is detected. |
| `audit-repo-hygiene` | `--repos <owner/repo,...>` *(required)*, `--format <json\|markdown>`, `--token`, `--app-id`, `--api-base-url`, `--root`, `--config` | Verifies `delete_branch_on_merge=true` and active default-branch `Protect main` rulesets (`RFC-001 §10.4` / `PM-004`). Exits `422` on drift. |
| `ticket-delivery` | `--event <pr-opened\|pr-merged\|verification-failed\|fix-pr-opened\|live-verified>` *(required)*, `--repo <owner/repo>` *(required)*, `--issues <1,2>` *(or `--text <str>`)*, `--sha <sha>`, `--run-url <url>`, `--live-url <url>`, `--package <spec>`, `--reason <text>`, `--dry-run`, `--token`, `--app-id`, `--api-base-url`, `--root`, `--config` | Enforces single-state `delivery:*` label mutual exclusion, auto-ensures labels, reopens closed issues on `verification-failed`, and closes open issues on `live-verified`. Exits `200` on success, `400` on missing/invalid flags. |
| `setup-app-secrets` | `--app-id <id>` *(required)*, `--orgs <csv>`, `--repos <csv>`, `--pem <path>`, `--vault-dir <dir>`, `--visibility <all\|private\|selected>`, `--app-id-secret <name>`, `--key-secret <name>`, `--vault`, `--cleanup-pem`, `--dry-run` | Requires at least one `--orgs` or `--repos` target. `--visibility` defaults to `all`. Searches `~/.config/build-once-spa/keys/` before `~/Downloads/`. |
| `context` *(deprecated)* | `<init\|sync\|check\|handoff>` *(required)*, `--root`, `--config`, `--dry-run`, `--report`, `--json`, `--force` *(init)*, `--notes <file>` *(handoff)* | Deprecated alias for `build-once-agentic context` (`@build-once-spa/agentic`); emits stderr warning and scheduled for removal in `@build-once-spa/governance@0.2.0`. Exit `0` ok, `1` findings, `2` usage/config error. See [`aiContext`](#aicontext-aicontextconfig). |

---

## Deterministic 5-State Ticket Delivery Lifecycle FSM (`ticket-delivery`)

`computeDeliveryTransition` and `applyDeliveryTransitionToGithub` (`src/tracker/deliveryFsm.ts`, `src/tracker/deliveryGithub.ts`) enforce a deterministic 5-state delivery lifecycle where **exactly one** `delivery:*` label may exist on an issue at any time (all other 4 states are deterministically stripped):

| Lifecycle Event (`--event`) | Precondition (`currentState`) | Next State (`labelToAdd`) | Issue State Mutation | Audit Comment Posted |
| :--- | :--- | :--- | :--- | :--- |
| `pr-opened` | Any state except `delivery:verification-failed` | `delivery:in-progress` | None | None |
| `pr-opened` | `delivery:verification-failed` | `delivery:remediating` | None | None |
| `fix-pr-opened` | Any state | `delivery:remediating` | None | None |
| `pr-merged` | Any state | `delivery:merged-pending-prod` | None | None |
| `verification-failed` | Any state *(including `delivery:live-verified` canary regressions)* | `delivery:verification-failed` | Reopens issue if `closed` | Yes (`commitSha`, `liveUrl`/`packageSpec`, `failureReason`, `runUrl`) |
| `live-verified` | Any state | `delivery:live-verified` | Closes issue if `open` | Yes (`commitSha`, `liveUrl`/`packageSpec`, `runUrl`) |

### Auto-Ensured Label Palette (`DELIVERY_LABEL_SPECS`)

| Label (`DeliveryState`) | Hex Color | Purpose |
| :--- | :---: | :--- |
| `delivery:in-progress` | `#1d76db` | Implementation PR is open and awaiting review/merge. |
| `delivery:merged-pending-prod` | `#fbca04` | Merged to `main`; awaiting live origin or registry verification. |
| `delivery:verification-failed` | `#d93f0b` | Post-deploy or live regression failed; issue reopened for remediation. |
| `delivery:remediating` | `#e99695` | Remediation PR is open to resolve a post-deploy verification failure. |
| `delivery:live-verified` | `#0e8a16` | Verified live in production or published registry; safe to close. |

### Closed-Loop AI Supervision: Before vs. After Quantitative Comparison

> **Plain-Language Summary:** Tickets never turn **"Done"** on merge alone—they stay in `Merged · Pending Live` (`delivery:merged-pending-prod`) until a headless browser confirms the real public site (or published registry) is serving the new SHA with zero errors, or automatically re-open as `Verification Failed` (`delivery:verification-failed`) with the exact failure log. This eliminates AI coding agents' **"Hallucinated Done"** failure mode where an agent declares victory after merge while production is broken or stale.

*Baseline assumptions: **10-engineer team**, **40 PRs/week** (~2,000 PRs/yr), **`$125/hr`** blended fully-loaded rate, conservative **8–15%** post-merge/deploy drift & false-"Done" rate.*

| Dimension | Before (Close-on-Merge + Manual Kanban) | After (`ticket-delivery` 5-State FSM + Live Verify) | Measurable Delta |
| :--- | :--- | :--- | :--- |
| **Post-Merge / Deploy Drift Detection Latency** | `2–48 hours` *(discovered by QA or customers)* | `60–180 seconds` *(post-deploy `verify --browser`)* | **40x–960x faster detection** |
| **False-"Done" Tickets (Closed While Broken/Stale)** | `8–15%` of shipped tickets | `0%` *(closed strictly on `live-verified`)* | **Eliminates "Hallucinated Done"** |
| **Status-Chasing & Manual Board Reconciliation** | `85–210 eng-hrs/yr` *(dragging cards, pinging Slack)* | `0` manual Kanban drags *(deterministic FSM)* | **`85–210 eng-hrs/yr` (`$10,600–$26,250/yr`) reclaimed** |
| **Conflicting Status Labels on Issues** | Frequent (`in-progress` + `done` left together) | Impossible *(strict 1-of-5 mutual exclusion)* | **100% deterministic board hygiene** |

**Explicit Trade-Offs & Where NOT to Adopt:**
- **Trade-offs:** Adds ~60–180s of post-deploy CI runtime per production merge and requires `issues: write` permission in your deploy/verify workflow.
- **Where NOT to adopt:** Skip the 5-state delivery FSM for disposable solo prototypes, documentation-only repos with no live deployed artifact, or repositories that do not yet have an automated post-deploy/package verification probe (enabling `live-verified` without a real probe would recreate false confidence).

---

## `IssueTrackerAdapter` Contract

`syncParentIssue`, `auditTicketDrift`, and remote `check-pr` depend exclusively on the vendor-neutral `IssueTrackerAdapter` interface (`src/tracker/types.ts`). `createGitHubTrackerAdapter` ships built-in (supporting `github.com`, GitHub Enterprise Server via `apiBaseUrl`, and automatic multi-org RS256 GitHub App token minting via `createGitHubAppTokenProvider`). Implement these 6 methods to plug in Jira, Linear, or GitLab:

```ts
export interface IssueTrackerAdapter {
  getPullRequest(ref: IssueRef): Promise<PullRequestRecord>;
  getIssueHierarchy(ref: IssueRef): Promise<IssueHierarchyRecord>;
  updateIssueState(ref: IssueRef, state: 'open' | 'closed'): Promise<void>;
  upsertMarkedComment(ref: IssueRef, marker: string, body: string): Promise<void>;
  listRecentMergedPrs(owner: string, repo: string, sinceIso: string): Promise<readonly PullRequestRecord[]>;
  listOpenIssues(owner: string, repo: string): Promise<readonly OpenIssueRecord[]>;
}
```

### Multi-Org GitHub App Auth Flow
1. Register **one** GitHub App with `Issues: Read and write` + `Pull requests: Read-only` (zero code-write access) and install it across all target user/org accounts.
2. Store `GOV_APP_ID` and `GOV_APP_PRIVATE_KEY` once per Organization in GitHub Organization Actions Secrets (via `npx build-once-gov setup-app-secrets --app-id <id> --orgs ... --vault`).
3. At runtime, `createGitHubAppTokenProvider` signs an RS256 App JWT with Node's native `node:crypto` and caches a 1-hour installation token per target repository owner (`GET /repos/{owner}/{repo}/installation` → `POST /app/installations/{id}/access_tokens`). Falls back to `SYNC_TOKEN` or `GITHUB_TOKEN` when App credentials are omitted.

---

## Where to Go Next

- [← Platform Monorepo Hub](../../README.md)
- [`@build-once-spa/deploy-cli`](../deploy-cli/README.md) — Immutable `version.json` stamping, static host adapters, and live Chromium smoke verification
- [`bbcawodu/engineering-rfcs`](https://github.com/bbcawodu/engineering-rfcs) — Executable RFC-001 through RFC-005 specifications and compiled JSON rule manifest
