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

Full field-by-field defaults, merge rules, and validation codes live in [**Portable AI Context Contract →**](../../docs/reference/agentic-context-contract.md). Key sections:

- **Base & Target Layout:** `extends` (ordered base context packs, e.g. `node_modules/@build-once-spa/agentic/base-context`), `dedupeInheritedCore` (`false`; set `true` to replace repeated parent `core.md` prose with a 1-line `extends` pin), `sourceDir` (`'.ai'`), `coreFile` (`'core.md'`), `modulesDir` (`'modules'`), `environmentFile` (`'modules/environment.md'`), `targets` (`[{ kind: 'agents-md', path: 'AGENTS.md' }]`), `budgets.alwaysLoadedBytes` (`16384`), `rfc.{ref,manifestPath}`, and `handoff.{path,repos,staleEnvDays}` (`'.ai/handoff.md'`, `[]`, `30`).
- **Rule Registry & Gates:** `rules` (`{ extends?, registryPath?, patches?, scope?, digest?: { enabled?, verbatimIds?, format?: 'list' | 'cue-index', mustOnlyIds? } }`), `bundle` (`context bundle`), `compose` (`context compose` — see [**Lossless Context Composition Contract →**](./docs/context-compose.md)), `duplicates` (`context check-duplicates`), `coverage` (`context check-coverage`), `hooks` (`context check-hooks`), and `install` (`context install`).

### Bundled Base Context Pack (`base-context/`)

`@build-once-spa/agentic` ships the `engineering-rfcs` **`v2.91`** pack (**113 rules** across 5 anchored `modules/*.md`, `core.md`, `rules/registry.json`, and `manifest.json` with SHA-256). Consumers upsert all 113 rules into any adapter (`agents-md`, `claude-md`, `gemini-md`, `cursor-rules`, `copilot-instructions`, `portable-profile`) and install across harnesses (`opencode`, `codex`, `gemini`, `claude`, `cursor`, `copilot`) using `aiContext.extends` (`['node_modules/@build-once-spa/agentic/base-context']`), `dedupeInheritedCore: true`, and Strategy A `rules.digest.format: 'cue-index'` (`<= 16,384` B L0). Compile custom manifests with `context compile-base --manifest <path|url> --out <dir>`, then run `context sync`, `context install`, `context rule list --cue <CUE>`, and `context rule resolve <ID>`.

### Zero-Side-Effect `SkillRegistry`, 3-Layer Skills CLI (`./skills`) & Conversation Miner (`skills mine`)

`@build-once-spa/agentic/skills` honors `"sideEffects": false` strictly (zero filesystem writes, symlinks, or subprocess/network calls on import) and resolves skills across 4 ordered layers: `--from <dir>` -> workspace packages (`package.json#agentskills` or `./skills`) -> `node_modules` -> isolated store (`--store-dir` > `AGENTIC_SKILL_STORE_DIR` > `~/.cache/build-once-agentic/skill-store`). `DEFAULT_SKILL_PACK` (`@build-once-spa/governance`, `@build-once-spa/npm-publisher`, `@build-once-spa/docs-tooling`) bootstraps into the isolated store via `npm install --ignore-scripts --no-audit --no-fund --no-save` (`skills bootstrap`), while `skills expose` / `skills sync` materialize compatible skills (`SkillCompatibilitySpec`) across `user` (`~/.config/opencode/skills`, `~/.agents/skills`, etc.) or `project` (`.opencode/skills`, `.agents/skills`) targets using `copy` or `symlink` mode without ever mutating `opencode.json`. Legacy bundled catalog helpers (`listBundledSkills`, `installBundledSkillsForHarnesses`) remain available alongside `skills mine`. Bundled skills include `backlog-management` (`skills/backlog-management/SKILL.md` + `./backlog` helpers: `auditBacklog`, `reconcileBacklogPriorityScores`, `detectBacklogDrift`) for provider-agnostic board membership, `ROI / Effort Points` Priority Score reconciliation, `Assign-at-Work-Start`, and title/body or cross-repo duplicate drift detection.

### Prompt Provenance & Signal Mining (`provenance/`)

Schema-validated, secret-/PII-free prompt provenance contracts (`validateSemanticEquivalences`, `validatePromptCorrectionsMarkdown`, `renderPromptCorrectionsTemplate`, `renderSemanticEquivalencesTemplate`) and configurable JSONL signal mining (`context mine-signals`, `mineSignalsFromJsonl`) extract durable rule candidates using injectable signal lists with zero hardcoded personal paths.

### Polymorphic Harness Config & High Verbosity (`harnessConfig/`)

`DEFAULT_HARNESS_CONFIG_REGISTRY` maps 8 harnesses (`agy`, `gemini-cli`, `opencode`, `agents`, `claude-code`, `codex`, `cursor`, `copilot`) with extensible `register(adapter)` support, safe dot-path operations (`readDotPath`, `writeDotPath`, `flattenConfigKeys`), and `mineHarnessSettings` / `loadHarnessSetting` / `setHarnessSetting` / `ensureHighVerbosity`.

> [!IMPORTANT]
> **Protected Settings Boundary:** In default `'agent'` actor mode, `harnessConfig` and `context install` **never read or mutate** `~/.gemini/antigravity-cli/settings.json` (`agy`) or `~/.gemini/config/config.json` (`gemini-cli`). `ensureHighVerbosity` returns `'suggest-user'` with `/effort` guidance; explicit `config get|set` fails closed (`403`, exit `3`) unless the user passes `--user-interactive` (`actor: 'user'`).

- **Composition & global install:** `base-context` packs layer in `extends` order beneath `.ai/`; `aiContext.install.directories` syncs `base-context/modules` (`~/.config/ai-context/base-modules`) and `.ai/modules` (`~/.config/ai-context/modules`) alongside adapters, `registry.json`, and skills. Offline clean-room transfer checks run in `cleanRoomTransfer.test.ts` (`RUN_LIVE_OPENCODE_EVAL=1` for live OpenCode eval), and programmatic harness load matrix, nonce smoke probes, and compliance evals are exported via `@build-once-spa/agentic/evals` (`src/evals/index.ts`).
- **Rule-symbol registry & test pyramid:** See [**Rule-Symbol Registry, L0 Digest & Resolver Architecture →**](../governance/docs/context-rule-registry.md) for registry schema, fail-closed codes, and canonical `#261` probe runbooks.
- **Exports:** `AGENTIC_BASE_CONTEXT_DIR`, `resolveAgenticBaseContextDir()`, `AGENTIC_SKILLS_DIR`, `resolveHarnessSkillsDir`, `installBundledSkillsForHarnesses`.

### Hardened Superset & Single-Active-Profile Switching

Consumer repositories can extend this package into a private, stricter superset using build-time composition (`aiContext.extends`, `aiContext.rules.extends + patches`, `aiContext.install`) while keeping `DataClassification` privacy boundaries (`RFC-004 §3.2`) intact. Run **one active profile at a time** for shared workstation paths and verify with `build-once-agentic context install --check`. See [**Hardened Superset & Single-Active-Profile Switching →**](./docs/hardened-superset-profiles.md) for the complete sanitized `my-private-ai-context` config and switching runbook.

### 5-Harness Subagent Adapters (`subagents sync|check`) & Fail-Closed Delegation (`delegate`, `delegate_task`)

Configure least-privilege `subagents` and `delegation` (`maxDepth: 1`, `canDelegate: false`, RFC-007 `resolveToolFloorProfile`, cycle detection, Zone 1 rejection) in `defineAgenticConfig`, then run `build-once-agentic subagents sync|check` to generate and drift-check `.agents/agents/<id>.md` (`agy`), `.opencode/agents/<id>.md` (V2 frontmatter), `.claude/agents/<id>.md`, `.codex/agents/<id>.toml`, and `.github/agents/<id>.agent.md` (`copilot`).

- **Headless CLI Delegation (`delegate`):** Run `build-once-agentic delegate --subagent <id> --objective <text> [--harness <agy|opencode|claude|codex|copilot>] [--dry-run] [--compact] [--json]` to construct a compact, secret-redacted `DelegationEnvelope` (`CONTEXT_ECHO` digest, `allowedCapabilities`, `reportSchema`), build the deterministic headless command (`opencode run`, `claude -p`, `codex exec`, `copilot -p`, `agy --headless`), and record sanitized telemetry (`parentSessionId`, `taskClass`, `toolId`, `modelId`, `gateOutcomes`) into `.ai/telemetry/sessions.jsonl`.
- **MCP Bridge (`delegate_task`):** `createDelegateMcpServer` and `createDelegateTaskMcpHandler` (`@build-once-spa/agentic/subagents`) expose `delegate_task` behind RFC-007 `evaluateMcpToolAccess`, enforcing `maxDepth: 1`, `canDelegate: false`, `AGENTIC_KILL_SWITCH=1`, Zone 1 rejection, and structured `DelegationChildReport` validation.
- **Future Remote-Worker Extension (A2A 1.0):** The `DelegationEnvelope` and `DelegationChildReport` contracts are transport-neutral; future remote-worker delegation will map `DelegationEnvelope` payloads onto [Agent2Agent (A2A 1.0)](https://a2a-protocol.org/latest/specification/) tasks while preserving the same local fail-closed guards and telemetry ledger.

### Runbook Templates (`./templates`) & Workspace Schema (`./workspace`)

- **Subpath exports:** `@build-once-spa/agentic/templates` (`renderModelGuideTemplate`, `renderTaskRunbookTemplate`, `checkModelGuideDrift`, `checkTaskRunbookDrift`) and `@build-once-spa/agentic/workspace` (`validateWorkspaceConfig`, `generateWorkspaceContext`, `checkWorkspaceDeterminism`).
- **5-part Configuration & Data Contracts:** See [**Templates & Workspace Context Contract →**](./docs/templates-and-workspace.md) for types, defaults (`8,192 B` workspace L0 cap / `12,288 B` module/template cap), merge rules, precedence, and validation codes.

### Exported Interfaces & Functions

All interfaces are exported from `@build-once-spa/agentic` (`src/index.ts`; full schema in [**Portable AI Context Contract →**](../../docs/reference/agentic-context-contract.md)):
- **Config & Context:** `defineAgenticConfig`, `loadGovernanceConfig`, `initContext`, `syncContext`, `checkContext`, `buildHandoff`, `writeHandoff`, `defaultHandoffProbe`, `loadContextSources`, `loadExtendedContextSources`, `AGENTIC_BASE_CONTEXT_DIR`, `resolveAgenticBaseContextDir`, `buildContextBundle`, `writeContextBundle`, `ContextBundleError`, `composeContext`, `resolveComposeConfig`, `verifyComposedOutput` (`@build-once-spa/agentic/compose`), `analyzeContextDuplicates`, `formatContextDuplicateReport`, `evaluateContextCoverage`, `formatContextCoverageReport`, `validateContextHooks`, `formatContextHooksReport`, `renderContextBody`, `renderForKind`, `resolveRfcPin`, `pinFromManifest`, `buildContextReport`, `formatContextReport`.
- **Templates (`./templates`) & Workspace (`./workspace`):** `renderModelGuideTemplate`, `checkModelGuideDrift`, `renderTaskRunbookTemplate`, `checkTaskRunbookDrift`, `sanitizeTemplateText`, `substituteTemplatePlaceholders`, `validateRenderedTemplate`, `checkTemplateDrift`, `DEFAULT_MODEL_ROLE_TIERS`, `DEFAULT_MODEL_COST_RULES`, `DEFAULT_TASK_RUNBOOK_ENTRIES`, `DEFAULT_TASK_RUNBOOK_VARIABLES`, `normalizeWorkspaceConfig`, `validateWorkspaceConfig`, `generateWorkspaceContext`, `checkWorkspaceDeterminism`, `DEFAULT_WORKSPACE_L0_MAX_BYTES`, `DEFAULT_WORKSPACE_MODULE_MAX_BYTES`.
- **Hooks & Checkpoint Gate (`./hooks`):** `runAgenticHook`, `AGENTIC_HOOK_KINDS`, `isAgenticHookKind`, `CHECKPOINT_GATE_MARKERS`, `evaluateCheckpointGate`, `evaluateCheckpointGatePayload`, `hasCheckpointMarkerTriplet` (`@build-once-spa/agentic/hooks`).
- **Harness Config, Skills & Miner (`#481`, `#442`, `#414`, `#302`):** `BUILTIN_HARNESS_DESCRIPTORS`, `DEFAULT_HARNESS_CONFIG_REGISTRY`, `createHarnessConfigAdapter`, `createHarnessConfigRegistry`, `PROTECTED_HARNESS_SETTINGS_SUFFIXES`, `ProtectedHarnessSettingsError`, `isProtectedHarnessSettingsPath`, `assertMutableByActor`, `readDotPath`, `writeDotPath`, `flattenConfigKeys`, `mineHarnessSettings`, `loadHarnessSetting`, `setHarnessSetting`, `ensureHighVerbosity`, `parseSkillFrontmatter`, `evaluateSkillCompatibility`, `DEFAULT_SKILL_PACK`, `resolveSkillStoreDir`, `createSkillProvider`, `createSkillRegistry`, `discoverSkills`, `bootstrapSkillStore`, `exposeSkills`, `runSkillsDoctor`, `syncSkills` (`@build-once-spa/agentic/skills`), `listBundledSkills`, `loadBundledSkillsManifest`, `installBundledSkills`, `resolveHarnessSkillsDir`, `installBundledSkillsForHarnesses`, `isProtectedSettingsPath`, `redactText`, `mergeRedactionCounts`, `readAgySessionEntries`, `readOpenCodeSessionEntries`, `WORKFLOW_SIGNATURES`, `mineConversationSkills`, `formatSkillMiningMarkdown`, `DEFAULT_RULE_SIGNALS`, `mineSignalsFromJsonl`, `validateSemanticEquivalences`, `validatePromptCorrectionsMarkdown`, `renderPromptCorrectionsTemplate`, `renderSemanticEquivalencesTemplate`.
- **Focused Profiles & Tool Floor (`RFC-007`):** `CANONICAL_TASK_CLASSES`, `isAgenticTaskClass`, `DEFAULT_CONTEXT_PROFILES`, `resolveContextProfileSpec`, `evaluateContextProfile`, `evaluateAllContextProfiles`, `formatContextProfilesReport`, `DEFAULT_TOOL_FLOOR_PROFILES`, `resolveToolFloorProfile`, `evaluateMcpToolAccess`, `filterMcpToolsForTaskClass`, `renderToolFloorAdapterSection`, `renderFocusedTaskAdapter`, `createFilteredMcpServer`.
- **Observability (`RFC-007 §4`), Progress Contract (`#177`), & Handoff (`RFC-006 §2.4`):** `DEFAULT_TELEMETRY_LEDGER_REL_PATH`, `resolveTelemetryLedgerPath`, `normalizeTelemetryCostClass`, `assertSafeTelemetryString`, `buildSessionTelemetryRecord`, `appendSessionTelemetry`, `readSessionTelemetryLedger`, `summarizeSessionTelemetry`, `renderSessionPrSummary`, `evaluateTelemetryAdvisories`, `TelemetryValidationError`, `ProgressContractError`, `formatRunningPrelude`, `formatCheckpointBlock`, `validateVisibleWorkLog`, `DEFAULT_EFFICIENCY_BUDGET`, `evaluateCircuitBreaker`, `loadBudgetState`, `raiseBudgetWindow`, `resetBudgetState`, `estimateTranscriptUsage`, `HANDOFF_TOOL_ALIASES`, `HANDOFF_TOOL_SPECS`, `isHandoffToolAlias`, `computeContextEchoDigest`, `verifyContextEcho`, `buildMultiToolHandoff`.
- **Router & CLI:** `resolveAgentTarget`, `resolveEffectivePolicy`, `matchesSimpleGlob`, `normalizeFreedomFloor`, `DEFAULT_AGENT_TARGETS`, `DEFAULT_ROUTING_POLICY`, `FREEDOM_TIER_FLOORS`, `ROLE_CAPABILITY_FLOORS`, `COST_CLASS_RANK`, `runAgenticCli`, `dispatchAgenticCli`, `parseAgenticFlags`, `createAgenticServices`, `handleAgenticAuditTooling`, `handleAgenticBudget`, `handleAgenticConfig`, `handleAgenticContext`, `handleAgenticEval`, `handleAgenticHandoff`, `handleAgenticHooks`, `handleAgenticObserve`, `handleAgenticRoute`, `handleAgenticSkills`, `handleAgenticToolFloor`, `handleAgenticWatchChecks`, `handleAgenticWorklogCheck`, `watchPullRequestChecks`, `compactFailedLog`, `createGhCommandRunner`, `computeAdaptivePollDelayMs`, `DEFAULT_ADAPTIVE_POLL_CONFIG`, `resolveAdaptivePollConfig`, `isPendingCheckBucket`, `isFailedCheckBucket`, `AGENTIC_CLI_USAGE`, `AGENTIC_CLI_VERSION`.
- **Inventory & Pre-Edit Guardrails (`./inventory`, `./guardrails`):** `@build-once-spa/agentic/inventory` (`scanAgentToolingInventory`, `runInventoryDriftChecks`, `auditAgentTooling`, `formatAgentToolingReport`) and `@build-once-spa/agentic/guardrails` (`evaluatePreEditApproval`, `classifyPromptIntent`, `isProtectedOutOfGitPath`, `isReadOnlyShellCommand`); full 5-part contract in [**Agent Tooling Inventory & Guardrails →**](./docs/agent-tooling-inventory.md).
- **Repo Metrics Subpath (`./metrics`):** `@build-once-spa/agentic/metrics` (`captureRepoMetrics`, `diffRepoMetrics`, `formatCaptureReportMarkdown`, `formatDiffReportMarkdown`, `executeMetricsCli`) re-exported directly from `@build-once-spa/governance/metrics`; see [**Repo Metrics Reference →**](../../docs/reference/repo-metrics.md).
- **Primary TypeScript Contracts:** `AiContextConfig`, `HarnessId`, `VerbosityLevel`, `HarnessConfigActor`, `HarnessDescriptor`, `HarnessConfigAdapter`, `MinedHarnessSetting`, `EnsureVerbosityResult`, `ContextReport`, `AgenticTaskClass`, `ContextProfileSpec`, `ToolFloorProfile`, `McpToolDescriptor`, `SessionTelemetryRecord`, `TaskProfile`, `RoutingPolicy`, `AgentTargetSpec`, `ResolvedAgentRoute`, `WatchChecksResult`, `AgenticCliResponse`.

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

### Visible Progress Contract & Checkpoint Gate (`RFC-004` / `#177`)

- **Pre-tool prelude (`formatRunningPrelude`, `evaluateCheckpointGate`):** Tool-using turns emit non-empty, ordered `**Running:**`, `**Why:**`, and `**Next:**` markers before dispatching tools; `evaluateCheckpointGatePayload` fails open (`MALFORMED_HOOK_PAYLOAD`) only on malformed JSON/objects and denies (`MISSING_CHECKPOINT_MARKERS`) whenever markers are absent.
- **Milestone checkpoints (`formatCheckpointBlock`, `validateVisibleWorkLog`):** Reports milestone evidence inside `---`-delimited `### Checkpoint #N` blocks (`**Running:**`, `**Why:**`, `**Result/evidence:**`, `**Next:**`) with flush-left clickable links outside tables, blockquotes, and code fences.
- **Efficiency circuit-breaker (`budget` & `hooks`):** `DEFAULT_EFFICIENCY_BUDGET` and `runAgenticHook` enforce privacy scans, staged path bounds, and token/USD/retry ceilings (`--kind pre-tool|pre-commit|pre-push|pr-check`).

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
| `build-once-agentic context compose` | `--root <dir>`, `--config <path>`, `--out <file>`, `--manifest <file>`, `--dry-run`, `--compact`, `--json` | `0` composed & verified · `1` missing source / unsafe output / resolution or self-check failure · `2` config/usage error |
| `build-once-agentic context check-duplicates` | `--root <dir>`, `--config <path>`, `--verbose`, `--json` | `0` clean · `1` duplicate findings · `2` missing/empty/invalid duplicates config or usage error |
| `build-once-agentic context check-coverage` | `--root <dir>`, `--config <path>`, `--json` | `0` clean · `1` missing archive/core/TASKS/provenance coverage · `2` missing/empty/invalid coverage config or usage error |
| `build-once-agentic context check-hooks` | `--root <dir>`, `--config <path>`, `--json` | `0` clean · `1` missing/inactive/stale hook problems · `2` missing/empty hooks config or usage error |
| `build-once-agentic context install` | `--root <dir>`, `--config <path>`, `--check`, `--dry-run`, `--json` | `0` clean/applied · `1` missing source or `--check` drift · `2` missing/empty config or protected settings guard |
| `build-once-agentic context compile-base` | `--manifest <path\|url>`, `--out <dir>`, `--dry-run`, `--json` | `0` compiled · `1` invalid manifest · `2` usage/missing file |
| `build-once-agentic context rule resolve <ID>` | `--root <dir>`, `--config <path>`, `--compact`, `--json` | `0` resolved · `1` not found/dangling/invalid registry · `2` usage/config error |
| `build-once-agentic context rule list` | `--cue <CUE>`, `--tier <MUST\|SHOULD>`, `--root <dir>`, `--config <path>`, `--json` | `0` listed · `1` invalid registry · `2` usage/config error |
| `build-once-agentic context mine-signals` | `--input <file>`, `--signals <a,b>`, `--out <file>`, `--compact`, `--json` | `0` mined · `2` missing input or usage error |
| `build-once-agentic context handoff` | `--root <dir>`, `--config <path>`, `--notes <file>`, `--check <file>`, `--require all\|merge-queue\|provenance`, `--template`, `--compact`, `--max-bytes <n>`, `--dry-run`, `--json` | `0` ok · `1` artifact gate findings · `2` missing notes/check file or config error |
| `build-once-agentic config <adapters\|mine\|get\|set\|ensure-verbosity>` | `--harness <id\|all>`, `--key <k>`, `--value <v>`, `--target <low\|medium\|high>`, `--actor <agent\|user>`, `--user-interactive`, `--home <dir>`, `--config-path <file>`, `--dry-run`, `--compact`, `--json` | `0` ok (or `suggest-user` advisory) · `1` invalid JSON · `2` usage error · `3` protected file in agent mode (`403`) |
| `build-once-agentic skills <list\|doctor\|sync\|bootstrap\|expose\|mine>` | `--from <dirs>`, `--store-dir <dir>`, `--registry <url>`, `--harnesses <id\|all>`, `--target-dir <dir>`, `--scope <user\|project>`, `--mode <copy\|symlink>`, `--skills <a,b>`, `--install-defaults`, `--prune`, `--strict`, `--home <dir>`, `--dry-run`, `--check`, `--compact`, `--json` | `0` ok · `1` drift/doctor fail · `2` usage · `3` protected (`403`) |

### Command Behavior & Side-Effects Matrix

Full contract: [**Agentic Skills & Command Side-Effects Contract →**](../../docs/reference/agentic-skills-contract.md).

| Command | Behavior & FS Paths Written/Deleted | Network / Pkg-Mgr & Guards |
| :--- | :--- | :--- |
| `skills list` / `doctor` | Read-only discovery (`--from`, workspace, `node_modules`, store) | None · `--strict` exits `1` on issues/empty |
| `skills bootstrap\|sync\|expose` | `bootstrap` writes `<store-dir>/package.json` & `node_modules/`; `expose` writes `<harnessSkillsDir>/<skill>/` (`user`/`project`, `copy`/`symlink`); `--prune` deletes stale dirs | `npm install --ignore-scripts --no-audit --no-fund --no-save` on `bootstrap` / `sync --install-defaults` · `--dry-run`, `--check`, compat skips, never mutates `opencode.json` |
| `context init\|sync\|check\|bundle\|compose\|check-duplicates\|check-coverage\|check-hooks\|install\|handoff` | `init` writes `.ai/**`; `sync`/`install` write targets/deletes `cleanupPaths` (`--skills` delegates to `skills sync`); `bundle`/`compose`/`handoff` write `--out`; `check*` read-only | Optional read-only `git`/`gh` in `handoff` · `--dry-run`, `--check`, blocks `~/.gemini/**` |
| `config get\|set\|ensure-verbosity` | `get` read-only; `set`/`ensure-verbosity` write non-protected harness JSON | None · `--dry-run`, `--actor agent` blocks `~/.gemini/antigravity-cli/settings.json` & `~/.gemini/config/config.json` (`403`, exit `3`) |
| `observe` / `route` / `tool-floor` / `watch-checks` / `metrics` | `observe record` appends `--ledger`; `metrics` writes `--json`/`--md` only; others read-only | `watch-checks` queries `gh` read-only · `observe` blocks secrets, `tool-floor` honors `AGENTIC_KILL_SWITCH=1` |
| `build-once-agentic handoff` | `--to <agy\|claude-code\|codex\|gemini-cli\|cursor\|copilot\|freebuff\|opencode\|aider>`, `--model <id>`, `--task-class <cls>`, `--role <tier>`, `--data <public-oss\|private-repo\|restricted-local>`, `--out <file>`, `--verify-echo <str> --expected-digest <hex>`, `--dry-run`, `--compact`, `--json` | `0` ok · `1` privacy egress blocked (`403`) or echo mismatch (`422`) · `2` usage error |
| `build-once-agentic tool-floor` | `--task-class <cls>`, `--tools-json <json\|file>`, `--check-tool <name>`, `--render-adapter`, `--kill-switch`, `--compact`, `--json` | `0` resolved/allowed · `1` tool denied (`403`) · `2` usage/JSON error |
| `build-once-agentic observe record` | `--repo <slug>`, `--task-class <cls>`, `--tool <id>`, `--model <id>`, `--cost-class <C0..C3>`, `--files`, `--commands`, `--handbacks`, `--gates`, `--tools`, `--input-tokens`, `--output-tokens`, `--token-evidence`, `--usd`, `--duration-ms`, `--ledger`, `--dry-run`, `--json` | `0` recorded · `1` secret/validation failure (`422`) · `2` usage error |
| `build-once-agentic observe summary` | `--ledger <path>`, `--repo <slug>`, `--agy-remaining-pct <0..100>`, `--compact`, `--json` | `0` ok (includes empirical quota/overburn advisories) · `1` invalid ledger record · `2` usage error |
| `build-once-agentic observe pr-summary` | `--ledger <path>`, `--session-id <id>`, `--last <n>`, `--json` | `0` rendered · `1` no matching session (`404`) · `2` usage error |
| `build-once-agentic budget <status\|check\|raise\|reset\|hook>` | `--tool <name>`, `--tokens <n>`, `--usd <n>`, `--calls <n>`, `--retries <n>`, `--spawns <n>`, `--add-calls <n>`, `--add-usd <n>`, `--add-tokens <n>`, `--reason <text>`, `--state <path>`, `--compact`, `--json` | `0` ok · `2` efficiency threshold exceeded (`429`) or usage error |
| `build-once-agentic hooks <run\|check>` | `--kind <pre-commit\|pre-push\|pre-tool\|pr-check>`, `--tool <name>`, `--root <dir>`, `--state <path>`, `--staged-files <csv>`, `--commit-msg <text>`, `--compact`, `--json` | `0` pass · `1` finding / `429` budget block · `2` usage error |
| `build-once-agentic route` | `--role <planner\|executor\|mechanical>`, `--data <public-oss\|private-repo\|restricted-local>`, `--context-bytes <n>`, `--min-freedom <0..1\|F0..F3>`, `--region <code\|offline>`, `--repo <owner/repo>`, `--file <path>`, `--task-class <cls>`, `--current-target <id>`, `--refusal-from <csv>`, `--refusal-fallback`, `--pools-json <json\|file>`, `--policy <file>`, `--compact`, `--json` | `0` route resolved · `1` no eligible candidate · `2` usage/JSON error |
| `build-once-agentic watch-checks` | `--repo <owner/repo>`, `--pr <N>`, `--fail-fast`, `--adaptive`, `--compact`, `--json` | `0` all checks pass · `1` check failure (classified `metadata-only` or `code-failure` with compact failed-step digest) · `2` usage/runner error |
| `build-once-agentic audit-agent-tooling` | `--root <dir>`, `--config <path>`, `--format json\|markdown`, `--json`, `--compact`, `--dry-run`, `--severity off\|warn\|enforce` | `0` clean / `off` / `warn` · `1` findings or drift in `enforce` mode · `2` usage/config error |
| `build-once-agentic eval [load-matrix\|compliance\|all]` | `--home <dir>`, `--workspace <dir>`, `--global-budget <n>`, `--workspace-budget <n>`, `--require-cue-index`, `--require-dedupe-core`, `--transcript <file>`, `--harness <id>`, `--model <id>`, `--threshold <0..1>`, `--registered-rules <csv>`, `--registry <file>`, `--compact`, `--json` | `0` evals pass · `1` load-matrix or threshold failure · `2` usage/input error |
| `build-once-agentic semantic-review` | `--list-rubrics`, `--input <file>`, `--target <ref>`, `--rubric <id>`, `--rubric-version <ver>`, `--max-modules <n>`, `--max-diff-chars <n>`, `--min-gravity <n>`, `--select-only`, `--out <file>`, `--dry-run`, `--compact`, `--json` | `0` pass · `1` unconfigured reviewer / schema or leak failure · `2` usage/input error |
| `build-once-agentic worklog-check` | `--file <path>`, `--input <path>`, `--text <md>`, `--jsonl`, `--mode strict\|adaptive`, `--require-checkpoint`, `--require-prelude`, `--expected-pr <csv>`, `--compact`, `--json` | `0` clean · `1` work-log format/heredoc/provenance violation · `2` usage/input error |
| `build-once-agentic metrics <capture\|diff>` | `capture`: `--root <path>`, `--repo <path>`, `--cmd "<script>"`, `--dist-dir <path>`, `--pack`, `--json [file]`, `--md [file]`; `diff`: `--before <file>`, `--after <file>`, `--json [file]`, `--md [file]` | `0` ok · `2` usage/input error |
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
- Portable AI context schema & engine contract: [`../../docs/reference/agentic-context-contract.md`](../../docs/reference/agentic-context-contract.md)
- Deterministic + semantic review pass contract: [`./docs/semantic-review-pass.md`](./docs/semantic-review-pass.md)
- Rule-symbol registry, L0 digest & `#261` eval runbook: [`../governance/docs/context-rule-registry.md`](../governance/docs/context-rule-registry.md)
- Governance CLI & `v2.49` merge gates: [`../governance/README.md`](../governance/README.md)
