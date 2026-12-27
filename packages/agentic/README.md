<div align="center">

# `@build-once-spa/agentic`

**Model-agnostic agentic engineering CLI and programmatic API: portable AI context packs (`AGENTS.md` / `CLAUDE.md` / `GEMINI.md`), deterministic drift/budget/safety checks, and cross-model session handoffs.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-brightgreen.svg)](../../.nvmrc)
[![Zero Framework](https://img.shields.io/badge/Dependencies-Governance_Core-0ea5e9.svg)](../governance/README.md)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Quickstart →**](#quickstart) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**Focused Profiles & Tool Floor (`RFC-007`) →**](#focused-context-profiles--least-privilege-tool-floor-rfc-007) · [**Session Observability (`RFC-007 §4`) →**](#structured-session-observability-rfc-007-4) · [**Cost & Freedom Router (`resolveAgentTarget`) →**](#cost-freedom--zero-lockout-router-resolveagenttarget) · [**CLI Commands & Exit Codes →**](#cli-commands-flags--exit-codes) · [**Migration from `build-once-gov context` →**](#migration-from-build-once-gov-context)

</div>

---

## Problem Solved

Switching between AI coding models or starting fresh sessions routinely loses repository invariants, duplicates rules across `AGENTS.md` / `CLAUDE.md` / `GEMINI.md`, or bloats always-loaded prompts past `16 KB` truncation cliffs. Keeping agentic workflows inside `@build-once-spa/governance` also conflated CI merge-gate enforcement with developer-facing agentic orchestration (context packs, handoffs, and upcoming cost/freedom-aware model routing).

`@build-once-spa/agentic` is the dedicated, model-agnostic CLI and TypeScript library for portable AI context (`RFC-006`) and agentic orchestration—sharing the same `build-once-spa.config.ts` contract and strict zero-`any` TypeScript standards as `@build-once-spa/governance`. See [`ADR-0001`](../../docs/adr/0001-agentic-package-and-repo-topology.md) for the topology decision.

---

## Quickstart

```bash
npm install -D @build-once-spa/agentic
npx build-once-agentic context init
npx build-once-agentic context sync --report
npx build-once-agentic context check
```

Programmatic usage:

```ts
import {
  checkContext,
  defineAgenticConfig,
  syncContext,
} from '@build-once-spa/agentic';

export default defineAgenticConfig({
  aiContext: {
    targets: [
      { kind: 'agents-md', path: 'AGENTS.md' },
      { kind: 'claude-md', path: 'CLAUDE.md' },
      { kind: 'gemini-md', path: 'GEMINI.md' },
    ],
  },
});
```

---

## Configuration & Data Contract

`@build-once-spa/agentic` loads the repository's `aiContext` configuration through `loadGovernanceConfig(rootDir, explicitPath?)`, and the shared governance `workLog` setting (`false | true | { verbosity?, delimiter?, requireScriptLinks? }`) controls the `context handoff --template` output.

### Resolution Precedence (Highest Wins)

1. **CLI flags** (`--root`, `--config`, `--dry-run`, `--report`, `--json`, `--force`, `--notes`)
2. **Environment variables** (standard process working directory & git/gh context for `handoff`)
3. **Explicit `--config <path>`**
4. **Auto-discovered root config** (`build-once-spa.config.ts` → `.mjs` → `.json` → `package.json#buildOnceSpa`)
5. **`presets: [...]`** merged left-to-right on top of `extends`
6. **`extends: "<path-or-pkg>"`** resolved recursively
7. **Built-in `DEFAULT_AI_CONTEXT_CONFIG`**

### `aiContext` Schema (`AiContextConfig`)

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `aiContext.extends` | `readonly string[]` | `[]` | Replace | Ordered base context pack directories (relative to repo root or absolute) layered beneath local sources; e.g. `packages/agentic/base-context` in this repo or `node_modules/@build-once-spa/agentic/base-context` in consumers. |
| `aiContext.sourceDir` | `string` | `'.ai'` | Replace | Directory holding `core.md`, `modules/*.md`, and `environment.md`. |
| `aiContext.targets` | `readonly { kind: 'agents-md' \| 'claude-md' \| 'gemini-md'; path: string }[]` | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Replace | Generated adapter files synced from `.ai/core.md` and module index. |
| `aiContext.budgets.alwaysLoadedBytes` | `number` | `16384` | Replace | Hard UTF-8 byte ceiling for always-loaded L0 adapter files (`RFC-006`). |
| `aiContext.budgets.moduleBytes` | `number` | `12288` | Replace | Soft UTF-8 byte budget per on-demand `.ai/modules/*.md` file. |
| `aiContext.rfc.ref` | `string \| undefined` | `rfcScore.rfcRef` | Replace | Pinned RFC manifest tag/ref stamped into generated adapters. |
| `aiContext.rfc.manifestPath` | `string \| undefined` | `undefined` | Replace | Optional local `rfc-manifest.json` path for offline pin resolution. |
| `aiContext.rules` | `{ extends?, registryPath?, patches?, scope?, digest? }` | `scope: 'global', digest: { enabled: false }` | Replace | Composes ordered base rule registries (`extends`, e.g. `resolveAgenticBaseRulesRegistryPath()`), optional local `registryPath`, and consumer-injectable `patches` (`add`, `override`, `disable`) for L0 digests and `context rule resolve <ID>`. |
| `aiContext.envFactStaleDays` | `number` | `90` | Replace | Age threshold (days) before `verifiedAt` facts in `environment.md` warn as stale. |
| `aiContext.bundle` | `{ output?, header?, title?, sections[] }` | `null` (disabled) | Replace | Configurable portable bundle sections for `context bundle` (`file`/`directory`/`skills`, heading templates `{name}`/`{path}`/`{file}`, strip front matter, sanitized paths + unsafe-output guard). |
| `aiContext.duplicates` | `{ roots[], extensions?, minWords?, jaccardThreshold?, ignorePairs?, followSymlinks? }` | `null` (disabled) | Replace | Configurable duplicate-content gate for `context check-duplicates` (defaults `['.md']`, 12 words, Jaccard `0.85`, no ignored pairs, symlinks skipped). |
| `aiContext.coverage` | `{ sourceDirs[], sourceExtensions?, archives[], equivalencePath?, tasks?, provenance? }` | `null` (disabled) | Replace | Archive/source/equivalence/TASKS/provenance coverage validation for `context check-coverage` (offline deterministic `0/1/2` exits). |
| `aiContext.hooks` | `{ git?: { hooksPath, files[] }, agents?: [{ harness, specFile, scriptRoot?, expectedNames[], requiredMatcher?, requiredType?, scriptPaths? }] }` | `null` (disabled) | Replace | Git hook + agent hook spec/script validation for `context check-hooks` (existence/executable/active path, expected names, matcher/type, missing/stale scripts). |
| `aiContext.install` | `{ homeDir?, workspaceDir?, requiredSources?, files[], directories?, pointers?, cleanupPaths? }` | `null` (disabled) | Replace | Declarative workstation/workspace adapter, skill, hook, and registry installation targets for `build-once-agentic context install [--check\|--dry-run]`. |

### Bundled Base Context Pack (`base-context/`)

`@build-once-spa/agentic` ships a repo-agnostic base context pack at `base-context/` (`core.md`, anchored `modules/*.md`, `manifest.json` with schema `1.0`, file list, and golden SHA-256). Consumers layer it beneath local sources with `aiContext.extends` (for example `extends: ['node_modules/@build-once-spa/agentic/base-context']` or `[resolveAgenticBaseContextDir()]`).

### Bundled Universal Skills (`skills/`)

`@build-once-spa/agentic` bundles 7 repo-agnostic `SKILL.md` playbooks at `skills/` (`rfc-001-audit`, `strict-ts-migration`, `modular-web-components`, `npm-package-publish`, `oss-docs-and-demos`, `markdown-to-pdf-docs`, `study-guide-rigor`) with `skills/manifest.json` (`listBundledSkills`, `loadBundledSkillsManifest`, `installBundledSkills` with `--dry-run` / `--check` idempotent installation).

- **Composition order:** base packs load in `extends` order, then local `.ai/` sources; base cores precede local core, modules merge by name (later/local wins), and environment facts merge by text.
- **Contract:** base core stays within headroom for both the `16,384 B` global budget and `8,192 B` workspace budget; modules carry anchored RFC rule IDs so registries/digests validate against composed modules. `manifest.json` pins the deterministic golden hash validated by `npm test`.
- **Global module installation & clean-room tests:** configure `aiContext.install.directories` to sync `base-context/modules` (`~/.config/ai-context/base-modules`) and `.ai/modules` (`~/.config/ai-context/modules`) alongside compiled adapters, `registry.json`, and bundled skills so non-repo/Desktop sessions can resolve rule digests cleanly. Offline clean-room non-repo transfer regression checks run in `cleanRoomTransfer.test.ts` (set `RUN_LIVE_OPENCODE_EVAL=1` to run the dual-mode live OpenCode evaluation).
- **Exports:** `AGENTIC_BASE_CONTEXT_DIR` (absolute packed directory path; resolves correctly from `src/` and `dist/`) and `resolveAgenticBaseContextDir()` (throws if the packaged asset is missing).

### Hardened Superset & Single-Active-Profile Switching

Consumer repositories can extend this package into a private, stricter superset (`my-private-ai-context`) using build-time composition (`aiContext.extends`, `aiContext.rules.extends + patches`, `aiContext.install`) while keeping duplication near zero and layering `DataClassification` privacy boundaries (`RFC-004 §3.2`) cleanly above org defaults. Run **one active profile at a time** when targeting shared workstation paths (`~/.gemini/`, `~/.config/opencode/`), and switch explicitly with `build-once-agentic context install --check` so concurrent profiles never cause last-writer-wins adapter drift.

### Exported Interfaces & Functions

All interfaces are exported from `@build-once-spa/agentic` (`src/index.ts`):
- **Config & Context API:** `defineAgenticConfig`, `loadGovernanceConfig`, `initContext`, `syncContext`, `checkContext`, `buildHandoff`, `writeHandoff`, `defaultHandoffProbe`, `loadContextSources`, `loadExtendedContextSources`, `AGENTIC_BASE_CONTEXT_DIR`, `resolveAgenticBaseContextDir`, `buildContextBundle`, `writeContextBundle`, `ContextBundleError`, `analyzeContextDuplicates`, `formatContextDuplicateReport`, `evaluateContextCoverage`, `formatContextCoverageReport`, `validateContextHooks`, `formatContextHooksReport`, `renderContextBody`, `renderForKind`, `resolveRfcPin`, `pinFromManifest`, `buildContextReport`, `formatContextReport`.
- **Focused Profiles & Tool Floor API (`RFC-007`):** `CANONICAL_TASK_CLASSES`, `isAgenticTaskClass`, `DEFAULT_CONTEXT_PROFILES`, `resolveContextProfileSpec`, `evaluateContextProfile`, `evaluateAllContextProfiles`, `formatContextProfilesReport`, `DEFAULT_TOOL_FLOOR_PROFILES`, `resolveToolFloorProfile`, `evaluateMcpToolAccess`, `filterMcpToolsForTaskClass`, `renderToolFloorAdapterSection`, `renderFocusedTaskAdapter`, `createFilteredMcpServer`.
- **Observability API (`RFC-007 §4`):** `DEFAULT_TELEMETRY_LEDGER_REL_PATH`, `resolveTelemetryLedgerPath`, `normalizeTelemetryCostClass`, `assertSafeTelemetryString`, `buildSessionTelemetryRecord`, `appendSessionTelemetry`, `readSessionTelemetryLedger`, `summarizeSessionTelemetry`, `renderSessionPrSummary`, `evaluateTelemetryAdvisories`, `TelemetryValidationError`.
- **Multi-Tool Handoff API (`RFC-006 §2.4`):** `HANDOFF_TOOL_ALIASES`, `HANDOFF_TOOL_SPECS`, `isHandoffToolAlias`, `computeContextEchoDigest`, `verifyContextEcho`, `buildMultiToolHandoff`.
- **Router API:** `resolveAgentTarget`, `resolveEffectivePolicy`, `matchesSimpleGlob`, `normalizeFreedomFloor`, `DEFAULT_AGENT_TARGETS`, `DEFAULT_ROUTING_POLICY`, `FREEDOM_TIER_FLOORS`, `ROLE_CAPABILITY_FLOORS`, `COST_CLASS_RANK`.
- **CLI API:** `runAgenticCli`, `dispatchAgenticCli`, `parseAgenticFlags`, `createAgenticServices`, `handleAgenticContext`, `handleAgenticHandoff`, `handleAgenticObserve`, `handleAgenticRoute`, `handleAgenticToolFloor`, `handleAgenticWatchChecks`, `watchPullRequestChecks`, `compactFailedLog`, `createGhCommandRunner`, `computeAdaptivePollDelayMs`, `DEFAULT_ADAPTIVE_POLL_CONFIG`, `resolveAdaptivePollConfig`, `isPendingCheckBucket`, `isFailedCheckBucket`, `AGENTIC_CLI_USAGE`, `AGENTIC_CLI_VERSION`.
- **TypeScript Contracts:** `AiContextConfig`, `AiContextBundleConfig`, `AiContextDuplicatesConfig`, `ContextBundleSectionConfig`, `ContextDuplicateIgnorePair`, `ContextBundleEntry`, `ContextBundleErrorCode`, `ContextBundleResult`, `ContextBundleSettings`, `ContextBundleWriteResult`, `ContextDuplicateItem`, `ContextDuplicatePair`, `ContextDuplicateReport`, `ContextDuplicatesSettings`, `ContextCoverageArchiveConfig`, `ContextCoverageTasksConfig`, `ContextCoverageProvenanceConfig`, `AiContextCoverageConfig`, `ContextCoverageReport`, `ContextCoverageSettings`, `ContextGitHooksConfig`, `ContextAgentHookTargetConfig`, `AiContextHooksConfig`, `ContextHooksReport`, `ContextHooksSettings`, `ContextHooksOptions`, `ContextSources`, `LoadedContextSources`, `ContextModule`, `EnvironmentFact`, `ContextFinding`, `ContextFindingCode`, `ContextFindingSeverity`, `ContextReport`, `RenderedTarget`, `RfcPin`, `ManifestLoader`, `HandoffProbe`, `AgenticTaskClass`, `ContextProfileSpec`, `ContextProfileOverrides`, `EvaluatedContextProfile`, `ToolCapability`, `ToolFloorProfile`, `ToolFloorOverrides`, `McpToolDescriptor`, `ToolAccessDecision`, `FilteredMcpToolsResult`, `McpJsonRpcRequest`, `McpJsonRpcResponse`, `FilteredMcpServerOptions`, `FilteredMcpServer`, `SessionTelemetryInput`, `SessionTelemetryRecord`, `SessionTelemetrySummary`, `TelemetryCostClass`, `TelemetryCostClassInput`, `TelemetryGateStatus`, `TelemetryTokenEvidence`, `TelemetryValidationErrorCode`, `TaskProfile`, `QuotaPoolSnapshot`, `PoolQuotaStatus`, `RoutingPolicy`, `RoutingPolicyOverride`, `AgentTargetSpec`, `ResolvedAgentRoute`, `RejectedCandidateReason`, `OptimizationAdvisory`, `AgentRoleTier`, `DataClassification`, `CostClass`, `FreedomTier`, `GhCommandResult`, `GhCommandRunner`, `PrCheckSnapshot`, `AdaptivePollConfig`, `WatchChecksClassification`, `WatchChecksOptions`, `WatchChecksResult`, `AgenticCliEvent`, `AgenticCliFlags`, `AgenticCliResponse`, `AgenticCliServices`.

---

## Focused Context Profiles & Least-Privilege Tool Floor (`RFC-007`)

Implements `RFC-007 §2` (per-task-class focused context selection) and `RFC-007 §3` (per-task-class least-privilege tool floor, generated adapter allowlists, and fail-closed MCP JSON-RPC tool filtering).

### Canonical 6-Task-Class Expansion Matrix

| Task Class | Default L2 Module Globs | L3 Env | Active Ceiling | Allowed Floor Capabilities |
| :--- | :--- | :---: | :---: | :--- |
| `read-only-audit` | `communication-evidence`, `engineering-baseline`, `workspace-rules`, `repo-map*` | No | `24,576 B` | `file-read`, `code-search`, `git-read`, `origin-read-probe` |
| `docs-only` | `communication-evidence`, `docs*`, `oss-docs*` | No | `24,576 B` | Read floor + `markdown-write`, `doc-audit` |
| `code-and-unit-test` | `engineering-baseline`, `workspace-rules`, `toolchain-verification`, `context-pack`, `style*` | No | `32,768 B` | Docs floor + `source-write`, `sandbox-build-test` |
| `ui-surface` | `engineering-baseline`, `communication-evidence`, `ui*`, `web-components*` | No | `32,768 B` | Code floor + `headless-browser-capture` |
| `cloud-iam-or-ci` | `engineering-baseline`, `execution-efficiency`, `toolchain-verification`, `cloud*` | Yes | `32,768 B` | Code floor + `iac-dry-run`, `zone-2-pr-and-ticket` |
| `release-or-incident` | `communication-evidence`, `execution-efficiency`, `toolchain-verification` | Yes | `32,768 B` | Read floor + `origin-read-probe`, `origin-rollback`, `zone-2-pr-and-ticket` |

> [!IMPORTANT]
> **Unconditional Safety Floors:** Zone 1 canonical mutations (`zone1Canonical: true`, `*merge_pr*`, `*publish_package*`, `*push_main*`) are blocked across **all** six task classes. Setting `AGENTIC_KILL_SWITCH=1` (or `--kill-switch`) immediately blocks all Zone 2 remote mutations and origin rollbacks while keeping local read-only diagnosis active.

### Profile & Tool-Floor Data Contracts

| Interface | Key Fields | Defaults & Precedence |
| :--- | :--- | :--- |
| `ContextProfileSpec` | `taskClass`, `description`, `moduleGlobs`, `includeEnvironment`, `maxActiveBytes` | CLI `--profile` > caller `overrides` > `DEFAULT_CONTEXT_PROFILES` |
| `ToolFloorProfile` | `taskClass`, `allowedCapabilities`, `deniedCapabilities`, `allowedToolGlobs`, `deniedToolGlobs`, `parkedSkillPacks`, `zone1HumanApprovalRequired` | `AGENTIC_KILL_SWITCH=1` / Zone 1 guard > caller `overrides` > `DEFAULT_TOOL_FLOOR_PROFILES` |
| `McpToolDescriptor` | `name`, `description?`, `capability?`, `mutating?`, `zone1Canonical?`, `inputSchema?` | Passed to `filterMcpToolsForTaskClass` and `createFilteredMcpServer` (`tools/list` + fail-closed `tools/call`) |

---

## Structured Session Observability (`RFC-007 §4`)

Appends secret-free JSONL records per completed agent session (`--ledger` > `AGENTIC_TELEMETRY_PATH` > gitignored `.ai/telemetry/sessions.jsonl`) and renders concise 3-line Markdown PR summaries (`renderSessionPrSummary`).

| Field | Type | Required | Semantics |
| :--- | :--- | :---: | :--- |
| `sessionId` / `timestamp` | `string` | Auto-filled | UUID correlation ID and ISO-8601 completion timestamp. |
| `repo` / `taskClass` | `string` / `AgenticTaskClass` | Yes | Target repository slug and canonical `RFC-007 §2` task class. |
| `toolId` / `modelId` / `costClass` | `string` / `'C0'\|'C1'\|'C2'\|'C3'` | Yes | Active harness, model ID, and normalized cost class (`C0`/`C1` default `$0`). |
| `toolsUsed` / `gateOutcomes` | `string[]` / `Record<string, 'pass'\|'fail'\|'skip'>` | Yes | Deduplicated tool names (no arguments) and redacted verification gate outcomes. |
| `filesTouchedCount` / `commandsRunCount` / `handbackCount` | `number` | Yes | Non-negative structural counts of modified files, commands, and handbacks. |
| `tokenEvidence` / `estimatedInputTokens` / `estimatedOutputTokens` / `estimatedUsd` / `durationMs` | `'measured'\|'estimated'` / `number` | Optional | Provenance-tagged token counts, metered USD cost, and elapsed milliseconds. |

> [!IMPORTANT]
> **Zero Secret or Raw Prompt Egress (`RFC-007 §4.2`):** `TelemetryValidationError` fails closed on API keys (`ghp_`, `github_pat_`, `sk-`, `AKIA`, `AIza`, `Bearer`, PEM headers), email PII, newlines, or identifiers exceeding `120` characters.

---

## Cost, Freedom & Zero-Lockout Router (`resolveAgentTarget`)

`resolveAgentTarget(task: TaskProfile, poolState: QuotaPoolSnapshot, policy?: RoutingPolicy): ResolvedAgentRoute` eliminates multi-day quota lockouts (`429 RESOURCE_EXHAUSTED`), offloads mechanical work from frontier pools to `$0` tiers, and handles false-positive refusals or offline/regional constraints deterministically.

> [!IMPORTANT]
> **Sanctioned-Selection Boundary:** `freedomScore` and `FreedomTier` (`F0`–`F3`) govern **sanctioned model, open-source harness, and local open-weight runtime selection only**. They never authorize bypassing OS/sandbox access controls, authentication, CAPTCHAs, or `RFC-004 §3.2` privacy/legal rules.

### Hard Filters (`MUST`, Never Relaxed for Cost)

1. **Privacy Egress Guard (`RFC-004 §3.2`):** Ad-funded or training-retaining `C1_HOSTED_FREE` tiers (`freebuff-cli`, `opencode-zen-free`) are allowed on `public-oss` only and hard-blocked on `private-repo` and `restricted-local`. `restricted-local` permits `C0_LOCAL_FREE` exclusively.
2. **Capability & Untruncated Context Floor:** Target must support `task.roleTier`, satisfy `maxContextBytes >= contextBytesRequired` (default `16,384` B), and meet `capabilityScore >= minCapability` (`planner: 0.88`, `executor: 0.70`, `mechanical: 0.60`).
3. **Quota Liveness & PAYG Cap:** Skips any pool with `now < exhaustedUntil` or `remainingPct <= 0`, and enforces `maxPaygUsdPerMtok` / `remainingBudgetUsd > 0` on `C3_PAYG_METERED`.
4. **Operational Freedom (`F0`–`F3`), Region/Offline & `refusal-fallback`:** Enforces `freedomScore >= minFreedom` (`F0=0.00`, `F1=0.35`, `F2=0.65`, `F3=0.85`), requires `offlineCapable` when `regionCode === 'offline'`, excludes `previousRefusalTargetIds`, and escalates the floor to `>= F2_OPEN_ROUTED_API` (`0.65`) on `refusalFallback`.

### `RoutingPolicy` Schema

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `targets` | `readonly AgentTargetSpec[]` | `DEFAULT_AGENT_TARGETS` (11 tools) | Candidate catalog spanning `C0`–`C3` (`ollama-local-coder`, `freebuff-cli`, `gemini-cli-free`, `opencode-zen-free`, `github-copilot-free`, `antigravity-gemini-pool`, `antigravity-third-party-pool`, `claude-code-subscription`, `codex-cli-subscription`, `cursor-agent-pool`, `byok-open-routed-payg`). |
| `defaultMinFreedom` | `number \| FreedomTier` | `0.35` (`F1_MANAGED_COMMERCIAL`) | Minimum operational freedom score `[0, 1]` before task/override escalation. |
| `failoverThresholdPct` | `number` | `20` | Remaining quota `%` below which `C2` pools are penalized so sibling healthy `C2` pools take over before `429`. |
| `maxPaygUsdPerMtok` | `number` | `5.0` | Hard per-MTok ceiling for `C3_PAYG_METERED` burst targets. |
| `costWeight` / `capabilityWeight` / `freedomWeight` | `number` | `0.45` / `0.35` / `0.20` | Multi-objective scoring weights across passing candidates. |
| `allowCopilotPrivateRepo` | `boolean` | `false` | Opt-in flag allowing `github-copilot-free` on `private-repo` (never `restricted-local`). |
| `overrides` | `readonly RoutingPolicyOverride[]` | `[]` | Per-`repo`, `pathGlobs`, `taskClass`, and `roleTier` overrides for floors, weights, preferred/disabled targets. |

---

## CLI Commands, Flags & Exit Codes

| Command | Flags | Exit Codes |
| :--- | :--- | :--- |
| `build-once-agentic context init` | `--root <dir>`, `--config <path>`, `--force`, `--dry-run`, `--json` | `0` ok · `2` usage/config error |
| `build-once-agentic context sync` | `--root <dir>`, `--config <path>`, `--dry-run`, `--report`, `--profile <cls\|all>`, `--json` | `0` ok · `2` missing `.ai/core.md` or invalid profile |
| `build-once-agentic context check` | `--root <dir>`, `--config <path>`, `--report`, `--profile <cls\|all>`, `--compact`, `--json` | `0` ok (`0` errors) · `1` drift/budget/profile ceiling failure · `2` usage/config error |
| `build-once-agentic context render-profile` | `--profile <cls>`, `--kind <adapter>`, `--out <file>`, `--dry-run`, `--json` | `0` rendered · `2` missing `.ai/core.md` or invalid profile |
| `build-once-agentic context bundle` | `--root <dir>`, `--config <path>`, `--dry-run`, `--json` | `0` written/reported · `1` missing source/unsafe output · `2` missing/empty bundle config or usage error |
| `build-once-agentic context check-duplicates` | `--root <dir>`, `--config <path>`, `--verbose`, `--json` | `0` clean · `1` duplicate findings · `2` missing/empty/invalid duplicates config or usage error |
| `build-once-agentic context check-coverage` | `--root <dir>`, `--config <path>`, `--json` | `0` clean · `1` missing archive/core/TASKS/provenance coverage · `2` missing/empty/invalid coverage config or usage error |
| `build-once-agentic context check-hooks` | `--root <dir>`, `--config <path>`, `--json` | `0` clean · `1` missing/inactive/stale hook problems · `2` missing/empty hooks config or usage error |
| `build-once-agentic context install` | `--root <dir>`, `--config <path>`, `--check`, `--dry-run`, `--json` | `0` clean/applied · `1` missing source or `--check` drift · `2` missing/empty config or protected settings guard |
| `build-once-agentic context rule resolve <ID>` | `--root <dir>`, `--config <path>`, `--compact`, `--json` | `0` resolved · `1` not found/dangling/invalid registry · `2` usage/config error |
| `build-once-agentic context handoff` | `--root <dir>`, `--config <path>`, `--notes <file>`, `--check <file>`, `--require all\|merge-queue\|provenance`, `--template`, `--dry-run`, `--json` | `0` ok · `1` artifact gate findings · `2` missing notes/check file or config error |
| `build-once-agentic handoff` | `--to <agy\|claude-code\|codex\|gemini-cli\|cursor\|copilot\|freebuff\|opencode\|aider>`, `--model <id>`, `--task-class <cls>`, `--role <tier>`, `--data <public-oss\|private-repo\|restricted-local>`, `--out <file>`, `--verify-echo <str> --expected-digest <hex>`, `--dry-run`, `--compact`, `--json` | `0` ok · `1` privacy egress blocked (`403`) or echo mismatch (`422`) · `2` usage error |
| `build-once-agentic tool-floor` | `--task-class <cls>`, `--tools-json <json\|file>`, `--check-tool <name>`, `--render-adapter`, `--kill-switch`, `--compact`, `--json` | `0` resolved/allowed · `1` tool denied (`403`) · `2` usage/JSON error |
| `build-once-agentic observe record` | `--repo <slug>`, `--task-class <cls>`, `--tool <id>`, `--model <id>`, `--cost-class <C0..C3>`, `--files`, `--commands`, `--handbacks`, `--gates`, `--tools`, `--input-tokens`, `--output-tokens`, `--token-evidence`, `--usd`, `--duration-ms`, `--ledger`, `--dry-run`, `--json` | `0` recorded · `1` secret/validation failure (`422`) · `2` usage error |
| `build-once-agentic observe summary` | `--ledger <path>`, `--repo <slug>`, `--agy-remaining-pct <0..100>`, `--compact`, `--json` | `0` ok (includes empirical quota/overburn advisories) · `1` invalid ledger record · `2` usage error |
| `build-once-agentic observe pr-summary` | `--ledger <path>`, `--session-id <id>`, `--last <n>`, `--json` | `0` rendered · `1` no matching session (`404`) · `2` usage error |
| `build-once-agentic route` | `--role <planner\|executor\|mechanical>`, `--data <public-oss\|private-repo\|restricted-local>`, `--context-bytes <n>`, `--min-freedom <0..1\|F0..F3>`, `--region <code\|offline>`, `--repo <owner/repo>`, `--file <path>`, `--task-class <cls>`, `--current-target <id>`, `--refusal-from <csv>`, `--refusal-fallback`, `--pools-json <json\|file>`, `--policy <file>`, `--compact`, `--json` | `0` route resolved · `1` no eligible candidate · `2` usage/JSON error |
| `build-once-agentic watch-checks` | `--repo <owner/repo>`, `--pr <N>`, `--fail-fast`, `--adaptive`, `--compact`, `--json` | `0` all checks pass · `1` check failure (classified `metadata-only` or `code-failure` with compact failed-step digest) · `2` usage/runner error |
| `build-once-agentic version` / `--version` | — | `0` ok |
| `build-once-agentic help` / `--help` | — | `0` ok |

---

## Migration from `build-once-gov context`

Per `RFC-001 §7.4` (Backwards Compatibility & Planned Sunset):

| Stage | Command | Status |
| :--- | :--- | :--- |
| **Canonical (`0.1.0+`)** | `build-once-agentic context <init\|sync\|check\|handoff\|rule resolve <ID>>` | Active, zero deprecation warnings. |
| **Deprecated Alias (`0.1.x`)** | `build-once-gov context <init\|sync\|check\|handoff\|rule resolve <ID>>` | Still functional; emits a stderr deprecation notice. |
| **Planned Sunset (`0.2.0`)** | `build-once-gov context` | Scheduled for removal in `@build-once-spa/governance@0.2.0`. |

---

## Where to Go Next

- Topology & sunset ADR: [`../../docs/adr/0001-agentic-package-and-repo-topology.md`](../../docs/adr/0001-agentic-package-and-repo-topology.md)
- Governance CLI & RFC-001 merge gates: [`../governance/README.md`](../governance/README.md)
