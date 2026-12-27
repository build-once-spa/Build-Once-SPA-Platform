<div align="center">

# `@build-once-spa/governance`

**CI-agnostic engineering governance CLI & programmatic API: parameterized `.ts`/`.mjs`/`.json`/`package.json` config, composable presets, RFC-001/004 AST linting, coverage floors, executable RFC scoring, provider-agnostic Changeset & TaskTracker ports, and tiered Delivery FSM v2.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-brightgreen.svg)](../../.nvmrc)

**Jump to:** [**Quickstart →**](#quickstart) · [**Config & Contracts →**](#configuration--subsystem-contracts) · [**CLI Reference →**](#cli-commands-flags--env-vars) · [**Delivery FSM & Ports →**](#deterministic-5-state-ticket-delivery-lifecycle-fsm--provider-ports) · [**Full Config Schema →**](../../docs/reference/governance-config-contract.md) · [**Polyglot & BYO RFCs →**](../../docs/reference/governance-polyglot-and-byo-rfcs.md)

</div>

---

## Problem Solved

Copying 200+ lines of CI YAML, inline PR checks, and hardcoded lint allowlists across every repository creates silent policy drift (`20/21` PRs merging without auto-linked tickets) and high cross-repo maintenance overhead (`~180 eng-hrs/yr` at 30-repo scale).

`@build-once-spa/governance` is **authored in maximum-strict TypeScript** with **0 runtime dependencies** (no SPA, browser, or cloud SDK coupling) and governs repositories across a continuous `[0, 1]` typing topology (**TypeScript, JavaScript, Python, C#/ASP.NET, C++**) plus external **SARIF 2.1.0** ingestion, provider-agnostic **GitHub/GitLab/local-git Changesets**, and **GitHub/Jira TaskTrackers**.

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
  changesetPolicy: { conventionalTitle: true, diffSizeBudget: { warnLines: 450 } },
  delivery: { verification: { floor: 'agentic' } },
});
```

---

## Configuration & Subsystem Contracts

Resolution precedence: **CLI flags > Env vars > `--config <path>` > root config (`build-once-spa.config.{ts,mjs,json}` / `package.json`) > `presets` > `extends` > `DEFAULT_GOVERNANCE_CONFIG`**.

| Top-Level Section | Default | Full Reference Contract |
| :--- | :--- | :--- |
| `target` & `typingStrictness` | `typescript` / `browser-modern` / `1.0` | [`docs/reference/governance-polyglot-and-byo-rfcs.md`](../../docs/reference/governance-polyglot-and-byo-rfcs.md) |
| `lint`, `coverage`, `rfcScore`, `presets`, `aiContext` | `80/75/80`, `bbcawodu/engineering-rfcs`, `['rfc-001']` | [`docs/reference/governance-config-contract.md`](../../docs/reference/governance-config-contract.md) |
| `changesetPolicy` *(alias `prPolicy`, sunset `0.2.0`)* | Universal checklist, `300`/`750`-line cap, `2×N` visual gate | [`docs/reference/changeset-provider-port.md`](../../docs/reference/changeset-provider-port.md) |
| `ticketSync` & 5-op `TaskTrackerAdapter` | GitHub Issues/Projects v2 & Jira Cloud REST v3 | [`docs/reference/task-tracker-provider-port.md`](../../docs/reference/task-tracker-provider-port.md) |
| `ticketSync.projectBoard` parity policy | `projectIds`, `ownerLogins`, `statusMapping`, `backlogStatus`, `normalizeLegacyClosedIssues`, `enforceIssueState`, `parityMode: 'enforce'` | [`docs/reference/governance-config-contract.md`](../../docs/reference/governance-config-contract.md) |
| `ticketSync.priorityScore` policy | `fieldName: 'Priority Score'`, `roiFieldName: 'ROI'`, `effortFieldName: 'Effort Points'`, `legacyFieldNames: ['Score']`, `decimals: 2`, `mode: 'enforce'`, `reportRankAdvisory: true` | [`docs/reference/governance-config-contract.md`](../../docs/reference/governance-config-contract.md) |
| `delivery.verification` (`QA > dev > agentic`) | `floor: 'agentic'` (up to `'all'`/`'qa'` Gold Standard) | [`docs/explanation/tiered-verification-delivery-fsm.md`](../../docs/explanation/tiered-verification-delivery-fsm.md) |

---

## CLI Commands, Flags & Env Vars

Every `build-once-gov <command>` accepts `--root <dir>` and `--config <path>`, returning structured JSON (or Markdown with `--format markdown`) and exiting `0` (`200`), or non-zero on `400` (usage/config), `404` (unknown command), or `422` (policy/gate violation).

| Command | Key Flags | Defaults & Env Fallbacks |
| :--- | :--- | :--- |
| `lint` | `--root`, `--config`, `--no-frameworks` | Merges `config.lint` (`siblingPaths`, `emptyDirs`, `strictHygiene`, `structure` — incl. domain `types.ts`/`types/`, `.nvmrc`, workflow DAG, landing READMEs); see [Mechanical vs. Non-Mechanical Boundary](../../docs/reference/governance-mechanical-checks.md). |
| `coverage-gate` | `--tests <csv>`, `--min-lines`, `--min-branches`, `--min-funcs`, `--include`, `--exclude` | Defaults to `config.coverage` (`80`/`75`/`80`). |
| `rfc-score` | `--rfc-source`, `--rfc-repo`, `--ref`, `--base`, `--all`, `--language`, `--runtime`, `--typing-strictness`, `--sarif-in`, `--fail-under`, `--warn-under`, `--warn-only`, `--ai-advisory`, `--format`, `--markdown-out`, `--sarif-out` | Defaults to `config.rfcScore`, `config.target`, and `config.typingStrictness`. |
| `rfc-rules` | `<list\|resolve\|diff\|validate\|migration-map>`, `--rfc-source`, `--rfc-repo`, `--ref`, `--id`, `--from`, `--to`, `--check-references`, `--fail-on-references`, `--format json\|markdown` | Lists active/deprecated/aliased rule IDs, resolves legacy IDs, diffs manifest revisions, validates lifecycle/alias graphs and active references, and emits a deterministic migration map. |
| `check-quality` | `--root`, `--config` | Verifies `changesetPolicy.templatePaths` contain all required template sections (and `repoScaffolds` drift when configured). |
| `check-doc-budget` | `--root`, `--config`, `--max-words` | Enforces `docBudget` Markdown word ceilings (`2500` default) without custom shell loops. |
| `repo` | `<sync\|check> [--dry-run] [--compact]` | Generates/verifies `.github/workflows/*.yml` and `.github/PULL_REQUEST_TEMPLATE.md` from `repoScaffolds` + `changesetPolicy`. |
| `check-changeset` *(alias `check-pr`)* | `--provider github-pr\|gitlab-mr\|local-git`, `--repo`, `--pr`, `--project`, `--mr`, `--gitlab-url`, `--base`, `--title`, `--body`, `--body-file`, `--labels`, `--no-ticket-required` | Env: `PR_TITLE`, `PR_BODY`, `GITLAB_TOKEN`, `GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`, `SYNC_TOKEN`, `GITHUB_TOKEN`. |
| `render-checklist` | `--files <csv>`, `--base <git-ref>`, `--labels <csv>`, `--format markdown\|json` | Emits triggered context sections (`Merge Queue`, `Commands/Method`, `Progress/Checkpoints` when `changesetPolicy.conditionalPrBodySections` matches changed files/labels) plus the 4-item Universal Floor + triggered Context Extensions checklist. |
| `sync-preview` | `--repo <o/r> --pr <n>` or `--project <g/r> --mr <iid>`, `--preview-url <url>`, `--sha <sha>`, `--manifest-url <url>`, `--subpaths <csv>`, `--retention-days <n>`, `--retention-mechanism <str>`, `--verified\|--failed`, `--no-update-body`, `--dry-run` | Upserts sticky `<!-- build-once-spa-preview-comment -->` comment and idempotently backfills `**Deployed Ephemeral Preview URL:**` into `## Testing Instructions` (`GOV_APP_ID` / `SYNC_TOKEN` / `GITHUB_TOKEN` / `GITLAB_TOKEN`). |
| `sync-parent-issue` | `--repo <o/r> --issue <n>` or `--work-item <PROJ-123>`, `--jira-url`, `--dry-run` | Rolls up sub-items across GitHub Issues or Jira Cloud. |
| `sync-parent-issue` | `--repo <o/r> --issue <n>`, `--repos <o/r,...> [--reconcile-boards]`, `--project-ids <PVT_...>`, or `--work-item <PROJ-123>`, `--jira-url`, `--dry-run` | Computes deterministic aggregate parent Epic `delivery:*` status + ProjectV2 board sync across sub-items (supports direct Epic or child lookup, multi-repo board reconciliation, and cross-owner ProjectV2 IDs via `--project-ids` / `GOV_PROJECT_IDS`). |
| `reconcile-ticket-status` | `--project-ids <PVT_...>`, `--owners <login,...>`, `--format json\|markdown`, `--dry-run` | Enforces single-source `delivery:*` label ↔ issue open/closed state ↔ ProjectV2 Status parity across configured boards; reads `ticketSync.projectBoard` policy (mapping, backlog, legacy normalization, issue-state enforcement, parity mode), flags > `GOV_PROJECT_IDS`/`GOV_PROJECT_OWNERS` > config > defaults, dry-run reports drift without mutations, exits `422` on unresolved drift in `enforce` mode. Closed issues referenced by a merged PR (`closedByPullRequestsReferences`) are repaired to `delivery:live-verified`/`Live Verified` and kept closed; closed active-label issues with no merged PR are reopened with an explanatory comment. |
| `reconcile-priority-score` | `--project-ids <PVT_...>`, `--owners <login,...>`, `--format json\|markdown`, `--dry-run` | Ensures computed `Priority Score` (`ROI / Effort Points`, rounded) NUMBER field on configured boards (renaming legacy `Score` or creating it), backfills values from canonical ROI/Effort fields with cross-board projection, reports missing/invalid inputs without fabrication, and emits advisory default-order Rank drift; reads `ticketSync.priorityScore`, flags/env > config > defaults, exits `422` on unresolved drift in `enforce` mode. |
| `audit-ticket-drift` | `--repos <owner/repo,...>`, `--lookback-days <n>`, `--format json\|markdown` | Exits `422` when any `DriftAnomaly` is detected. |
| `audit-repo-hygiene` | `--repos <owner/repo,...>`, `--format json\|markdown` | Verifies `delete_branch_on_merge=true`, default-branch `Protect main` rulesets (`PM-004`), and optional `repoHygiene.expectedHomepage(s)` / `forbiddenDescriptionTerms` GitHub About metadata checks. |
| `ticket-delivery` | `--event <pr-opened\|pr-merged\|verification-failed\|fix-pr-opened\|live-verified>`, `--repo <o/r> (--issues <1,2> \| --from-commit <sha> \| --pending-prod)` or `--work-items <PROJ-123>`, `--resolve-closing-prs` (with `pr-merged` + one `--issues`), `--tier agentic\|dev\|qa`, `--stage pre-prod\|post-prod`, `--floor agentic\|dev\|qa\|all`, `--verifier <actor>`, `--sha`, `--live-url`, `--package`, `--reason`, `--dry-run` | Enforces 1-of-5 `delivery:*` label mutual exclusion, SHA-bound verification ledger, Projects v2 Status + `Verification` sync, and `0`-issue no-op exit `0`. `--resolve-closing-prs` resolves cross-repo `closedByPullRequestsReferences`, skips `not_planned`/unmerged/no-active-label cases, and applies the normal `pr-merged` transition. |
| `setup-app-secrets` | `--app-id <id>`, `--orgs <csv>`, `--repos <csv>`, `--pem <path>`, `--vault`, `--cleanup-pem`, `--dry-run` | Configures org/repo GitHub App secrets (`GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`); gated by `AGENTIC_KILL_SWITCH=1` (`409`). |
| `mcp` | `--task-class <read-only-audit\|docs-only\|code-and-unit-test\|ui-surface\|cloud-iam-or-ci\|release-or-incident>`, `--describe`, `--compact` | Zero-dependency stdio JSON-RPC 2.0 MCP server (`<= 600` schema tokens, 2 read-only tools for code/audit classes, +`ticket_delivery` for release/CI classes gated by `AGENTIC_KILL_SWITCH=1`). |
| `context` *(deprecated)* | `<init\|sync\|check\|handoff\|rule resolve <ID>>` | Deprecated alias for `@build-once-spa/agentic` (sunset `0.2.0`). |

> [!TIP]
> **Delta-First `--compact` Mode & Uniform Kill Switch (`RFC-007`):** Pass `--compact` to `lint`, `rfc-score`, `check-changeset`, `check-pr`, `check-quality`, or `coverage-gate` for 1-line passing summaries and delta-only failures (`>= 10x` lower token burn). Setting `AGENTIC_KILL_SWITCH=1` returns `409 Kill Switch Active` on non-`--dry-run` `ticket-delivery`, `sync-parent-issue`, `setup-app-secrets`, and mutating MCP calls.

### Handoff Artifact Gate (Offline, Deterministic)
Pure validators (`validateHandoffArtifacts`, `HANDOFF_ARTIFACT_TEMPLATE`) live in governance; the single CLI surface is `build-once-agentic context handoff --check HANDOFF.md --require all|merge-queue|provenance` / `--template` in agentic (no new top-level validator command).

- **One artifact gate (`--require all|merge-queue|provenance`):** merge-queue requires contiguous numbered linked targets, rationale, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder; when published packages are affected, the queue must include the package release/publish PR (e.g., `chore(release): version packages` / `changeset-release/main`) as the publish approval gate with post-publish verification, and must never omit package publish/release PRs from the merge plan; the explicit `no ordered merge queue required — <concrete rationale>` exemption applies only to trivial single-target/order-insensitive work and requires a concrete rationale (technical independence alone does not exempt multi-PR batches with overlapping files, shared ticket closure, batched approvals, or post-merge tails); provenance requires observable `Commands/Method` plus `Progress/Checkpoints` (>= 2 checkpoints); `--template` emits a passing template.
- **PR-body fields (context-triggered):** `changesetPolicy.conditionalPrBodySections` adds `Merge Queue` / `Commands/Method` / `Progress/Checkpoints` only when matching changed files or labels apply; `render-checklist` renders them dynamically and `check-changeset` validates them — no always-present template fields or bespoke parser.
- **Configurable `workLog` (`false | true | { verbosity?, delimiter?, requireScriptLinks? }`):** defaults to `true` → resolved `{ enabled: true, verbosity: 'detailed', delimiter: '---', requireScriptLinks: true }`; `false` disables the verbose work-log template baseline while core provenance/merge-queue gates remain; an object enables with overrides (plain object, unknown keys/invalid types rejected at config load).\n- **Visible work-log baseline:** `context handoff --template` shows the checkpoint shape (`Checkpoint — phase`, `Running:` commands, `Why:`, `Result/evidence:`, `Next:`) and completion end-state summary (`changes made`, verification evidence, remaining approval-gated steps, gaps), matching RFC-004 §4.11, including a clickable link to executed script files plus a short summary for interpreter commands and clear `---` delimiters between completed checkpoints with each checkpoint titled `Checkpoint # - title`, publish candidate PR links immediately after creation and repeat them while waiting on checks, and produce a detailed end-state report with PR links, changes, verification evidence/metrics, script links+summaries, merge queue/exemption, pending approvals/open tickets, and gaps.
- **Pre-execution plan step summary:** the template prints the RFC-004 §3.3/§4.11 requirement to show a concise, semi-detailed ordered bullet list of every planned step (targets, prerequisites, verification/stop conditions, expected outputs) in the user-visible gate message before the first action after planning; no tool call/action precedes it, material plan changes re-print an updated summary before the next action, and trivial single-step reads are exempt (kept even when `workLog: false`).
- **Optional `aiContext.rules` composable rule-symbol registry + L0 digest:** `{ extends?, registryPath?, patches?, scope?, digest?: { enabled?, verbatimIds? } }`; omitted = legacy prose-only behavior (digests disabled, validators inactive). When configured, `extends` loads ordered base registries before optional `registryPath` and consumer `patches` (`add`, `override`, `disable`), failing closed on invalid registries or unknown patch IDs (`rule-patch-unknown`), and renders a deterministic `Rule digest` section + feeds `context rule resolve <ID>`. Full schema/validation details: [Configuration & Data Contract](../../docs/reference/governance-config-contract.md#aicontext-aicontextconfig).
- **Composable base context packs (`aiContext.extends`):** ordered base pack directories (relative to repo root, e.g. an installed package asset dir, or absolute) laid out like `.ai/` (`coreFile` + `modulesDir` + optional `environmentFile`). Base packs load before local sources: cores concatenate in `extends` order then local; modules and environment facts are merged with later sources overriding earlier by name/fact text (local wins); duplicate module names from different packs resolve deterministically; rule registry remains local and anchors validate against composed modules; budgets apply to the composed output. `extends-missing` / `extends-duplicate` are errors that fail `context check` and block `context sync` writes. `loadExtendedContextSources` exposes `{ sources, findings }`; `loadContextSources` returns composed sources.
- **Configurable portable bundle & duplicate-content gate:** `aiContext.bundle` (`output?`, `header?`, `title?`, `sections` of `kind: 'file' | 'directory' | 'skills'` with `path`, optional `heading`, `headingTemplate` placeholders `{name}`/`{path}`/`{file}`, `recursive`, `extensions`, `stripFrontMatter`) powers `context bundle`/`writeContextBundle` (deterministic sections, workstation-path sanitization, fail-closed unsafe-output guard, dry-run). `aiContext.duplicates` (`roots`, `extensions?`, `minWords?=12`, `jaccardThreshold?=0.85`, `ignorePairs?`, `followSymlinks?=false`) powers `context check-duplicates`/`analyzeContextDuplicates` (exact + near Jaccard pairs, ignored-pair exceptions, deterministic exit codes). CLI exits `0` clean/written, `1` findings/missing source/unsafe output, `2` missing/invalid config. Full contract: [Configuration & Data Contract](../../docs/reference/governance-config-contract.md#aicontext-aicontextconfig).
- **Configurable archive-coverage validation:** `aiContext.coverage` (`sourceDirs`, optional `sourceExtensions?`, `archives[{name,file,coreFile?,catalogFile?}]`, optional `equivalencePath?`/`tasks?`/`provenance?`) powers `context check-coverage` / `evaluateContextCoverage` / `formatContextCoverageReport` (lossless archive lead extraction, pin normalization, semantic-equivalence mapping, core-index checks, TASKS headings, provenance rows with configurable external roots/prefixes; deterministic offline exit `0` clean / `1` missing / `2` config error).
- **Configurable hook/agent-hook validation:** `aiContext.hooks` (`git?:{hooksPath,files[]}`, `agents?:[{harness,specFile,scriptRoot?,expectedNames[],requiredMatcher?,requiredType?,scriptPaths?}]`) powers `context check-hooks` / `validateContextHooks` / `formatContextHooksReport` (git hook existence/executable/active `core.hooksPath`; agent hooks JSON schema, expected names, matcher/type contracts, script existence/non-empty/stale path checks; injectable git config reader for offline tests; deterministic offline exit `0` clean / `1` problems / `2` config error).
- **Rule resolver CLI (`context rule resolve <ID> [--root <dir>] [--config <path>] [--compact] [--json]`):** resolves registry ids and one-hop aliases (`canonicalId`, authoritative module-anchor text, alias warning) offline from `aiContext.rules.registryPath`; `RFC-*` ids resolve through the pinned manifest (`loadRfcManifest` + `resolveRfcRuleId`). Exit codes: `0` resolved, `1` not found/dangling/invalid registry finding, `2` usage/config error (missing id, registryPath not configured). Default text prints authoritative rule text; `--json` exposes structured `{requestedId, canonicalId, source, rule, text, warning?}`; `--compact` emits one deterministic `RESOLVED ...` line.
- **Shared context install layout & drift engine (`contextInstall.ts`) + declarative CLI (`context install`):** exports `CONTEXT_HARNESS_INSTALL_TARGETS` (OpenCode `~/.config/opencode/AGENTS.md`, Codex `~/.codex/AGENTS.md`, Gemini `~/.gemini/GEMINI.md`, Claude `~/.claude/CLAUDE.md` optional-dir, Cursor `.cursor/rules/core.mdc`, Copilot `.github/copilot-instructions.md`), `CONTEXT_REGISTRY_INSTALL_TARGET` (`~/.config/ai-context/rules/registry.json`), injectable `resolveHarnessInstallTarget`/`resolveRegistryInstallPath`, declarative `aiContext.install` config, and `build-once-agentic context install [--check|--dry-run]` with fail-closed protected CLI settings guards.
- **Installed-state drift (local workstation):** `ai-context` `npm run install:check` (backed by `scripts/install.ts --check`) compares installed adapters/skills/hooks against canonical output and exits `1` on drift; intentionally local-only, never remote CI.
- **Portable parallel task runner (`run-parallel`):** runs independent `package.json` scripts, `.ts`/`.mts`/`.js`/`.mjs`/`.cjs` files (via Node native execution), and executable scripts concurrently with `shell: false`, bounded `--concurrency`, `--settle` (default) vs `--fail-fast`, `SIGINT`/`SIGTERM` child cleanup, `--stream`, `--verbose`, `--compact`, and `--json`. Exit codes: `0` all passed, `1` any task failed/cancelled, `2` invalid flags or unresolved target before spawning. Keep dependent build-then-test stages separated with `&&` so shared artifact writes stay ordered (`RFC-001 §10.4.1`).

---

## RFC Rule Lifecycle & Backwards-Compatible Migrations (`rfc-rules`)

Rule IDs are a public contract. Never reuse or recycle a retired ID. When a rule is merged, renamed, or retired:

- Keep canonical active rules in `rules[]`; optional `lifecycle: 'deprecated'` rules carry `deprecation: { since, reason, owner, supersededBy?, reviewBy?, expiresAt? }`.
- Record every retired ID in top-level `ruleAliases[]`: `{ id, canonicalId, since, retiredIn, reason, owner, reviewBy?, expiresAt? }`. Aliases point to one canonical active rule, are excluded from scoring denominators/weights, and never bypass `MUST` enforcement.
- Keep historical tags, `CHANGELOG.md` entries, post-mortems, and immutable `docUrl` pins untouched. Pinned historical manifests remain self-contained; new alias metadata never rewrites old releases.
- Preserve obligations when consolidating: a merged rule aggregates every retired obligation and keeps the strongest required tier. One-shot additive rules need no migration metadata.

```bash
# Inspect lifecycle state or resolve a retired ID (prints a bounded deprecation warning)
npx build-once-gov rfc-rules list --rfc-source rules/rfc-manifest.json
npx build-once-gov rfc-rules resolve --id RFC-001-OLD-RULE --ref v2.41

# Validate alias graph, then warn on stale retired IDs in current docs/config (history is exempt)
npx build-once-gov rfc-rules validate --rfc-source rules/rfc-manifest.json --check-references

# Deterministic release diff and human-readable compatibility table
npx build-once-gov rfc-rules diff --rfc-repo bbcawodu/engineering-rfcs --from v2.37 --to v2.41
npx build-once-gov rfc-rules migration-map --rfc-repo bbcawodu/engineering-rfcs --ref v2.41 --format markdown
```

**Valid vs invalid:** Valid: old ID `R1` maps to canonical `R2` with owner/reason/expiry; `rfc-score` evaluates `R2` once. Invalid: `R1` remains in `rules[]` beside `R2`, an alias targets another alias or missing rule, a retired ID is reused for a new rule, or metadata lacks an owner/expiry. **Rollout order:** upgrade the governance reader/validator first, then publish a manifest that retires IDs; never mutate existing release tags.

---

## Deterministic 5-State Ticket Delivery Lifecycle FSM & Provider Ports

`computeDeliveryTransition` and `TaskTrackerAdapter` enforce **strictly 1 active `delivery:*` label** per work item (`delivery:in-progress` `#1d76db`, `delivery:merged-pending-prod` `#fbca04`, `delivery:verification-failed` `#d93f0b`, `delivery:remediating` `#e99695`, `delivery:live-verified` `#0e8a16`), automatically reopening on failure and closing only when the terminal gate and configured `delivery.verification.postProdFloor` pass.

*Baseline: 10-engineer team, 40 PRs/week, `$125/hr`, conservative 8–15% post-merge/deploy drift rate.*

| Dimension | Before (Close-on-Merge + Manual Kanban) | After (`ticket-delivery` 5-State FSM + Live Verify) | Measurable Delta |
| :--- | :--- | :--- | :--- |
| **Drift Detection Latency** | `2–48 hours` *(discovered by QA/users)* | `60–180 seconds` *(post-deploy `verify --browser`)* | **40x–960x faster detection** |
| **False-"Done" Tickets** | `8–15%` closed while broken/stale | `0%` *(closed strictly on `live-verified` + floor)* | **Eliminates "Hallucinated Done"** |
| **Manual Board Reconciliation** | `85–210 eng-hrs/yr` | `0` manual Kanban drags | **`$10.6K–$26.2K/yr` reclaimed** |

- **Trade-offs & Where NOT to Adopt:** Adds ~60–180s post-deploy CI runtime and requires `issues: write`; skip for disposable solo prototypes without an automated post-deploy/publish probe.
- **Multi-Org GitHub App Auth:** Register one GitHub App (`Issues: R/W`, `Pull requests: R`, zero code-write), store `GOV_APP_ID` + `GOV_APP_PRIVATE_KEY` via `setup-app-secrets`, and `createGitHubAppTokenProvider` mints cached 1-hour per-owner installation tokens (`SYNC_TOKEN` / `GITHUB_TOKEN` fallback).
- **Provider-Agnostic Ports:** See [`docs/reference/changeset-provider-port.md`](../../docs/reference/changeset-provider-port.md) (`ChangesetAdapter`) and [`docs/reference/task-tracker-provider-port.md`](../../docs/reference/task-tracker-provider-port.md) (5-op `TaskTrackerAdapter` for GitHub & Jira Cloud; legacy `IssueTrackerAdapter` deprecated until `0.2.0`).

---

## Where to Go Next

- [← Platform Monorepo Hub](../../README.md)
- [`docs/reference/governance-config-contract.md`](../../docs/reference/governance-config-contract.md) — Full `GovernanceConfig` schema & preset expansions
- [`docs/reference/governance-polyglot-and-byo-rfcs.md`](../../docs/reference/governance-polyglot-and-byo-rfcs.md) — Polyglot `[0, 1]` typing topology, SARIF 2.1.0 & BYO RFC manifest contract
- [`@build-once-spa/deploy-cli`](../deploy-cli/README.md) — Immutable `version.json` stamping, static host adapters & live Chromium smoke verification
- [`bbcawodu/engineering-rfcs`](https://github.com/bbcawodu/engineering-rfcs) — Executable RFC-001 through RFC-006 specifications
