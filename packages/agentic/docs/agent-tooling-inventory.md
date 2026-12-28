# Agent Tooling Inventory & Pre-Edit Approval Guardrails

**Deterministic inventory discovery, drift/pin/install validation (`./inventory`, `audit-agent-tooling`), and pre-edit approval enforcement (`./guardrails`) for `@build-once-spa/agentic`.**

Jump to: [Configuration & Data Contract](#configuration--data-contract) · [Inventory & Drift Checks (`#196`)](#inventory--drift-checks-196) · [Pre-Edit Approval Guardrails (`#248`)](#pre-edit-approval-guardrails-248) · [Exported Interfaces & Functions](#exported-interfaces--functions) · [CLI Flags & Exit Codes](#cli-flags--exit-codes)

---

## Configuration & Data Contract

### 1. Resolution Precedence (Highest Wins)

1. **CLI flags** (`--root`, `--config`, `--format`, `--json`, `--compact`, `--dry-run`, `--severity`)
2. **Explicit `--config <path>`** (standalone `AgentToolingAuditConfig` JSON or `build-once-spa.config.*` with `agentTooling` / `rfcScore.rfcRef`)
3. **Auto-discovered root config** (`build-once-spa.config.ts` -> `.mjs` -> `.json` -> `package.json#buildOnceSpa`)
4. **Built-in defaults** (`severity: 'enforce'`, `nearDuplicateThreshold: 0.75`, `repeatedToolThreshold: 3`, read-only `dryRun: true`)

### 2. Schema & Defaults (`AgentToolingAuditConfig`)

| Field | Type | Default | Semantics |
| :--- | :--- | :--- | :--- |
| `severity` | `'off' \| 'warn' \| 'enforce'` | `'enforce'` | `off` skips checks (`exit 0`); `warn` emits advisories (`exit 0`); `enforce` fails (`exit 1`) on errors. |
| `canonicalPins` | `Record<string, string>` | `{}` (or `rfcScore.rfcRef` via CLI) | Expected canonical versions keyed by target (e.g. `manifest`, `rfc-001`, `@scope/pkg`). |
| `skillsDirs` | `readonly string[]` | `['skills', '.ai/skills', 'packages/agentic/skills']` | Directories scanned for `*/SKILL.md` frontmatter (`name`, `description`, `status`). |
| `skillsIndexPaths` | `readonly string[]` | `['.ai/modules/skills-index.md', 'skills/manifest.json']` | Skills index sources checked against scanned skills for unindexed/orphan drift. |
| `taskRunbookPaths` | `readonly string[]` | `['TASKS.md', 'runbooks/TASKS.md']` | Task runbooks split by `##`/`###` headings into `kind: 'task'` records. |
| `cliCommands` | `readonly string[]` | `[]` (merged with `KNOWN_AGENTIC_CLI_COMMANDS`) | Additional CLI commands considered valid when referenced by skills, tasks, or workflows. |
| `installTargets` | `readonly InstallTargetMapping[]` | `[]` | `{ harness, sourceDir, targetDir }` pairs checked read-only by SHA-256 checksum. |
| `observeLedgerPath` | `string \| undefined` | `undefined` | Optional `sessions.jsonl` path; reports `status: 'unknown'` when absent (never fabricated). |
| `exemptions` | `readonly AgentToolingExemption[]` | `[]` | `{ target, owner, reason, expiry }` entries suppressing matching findings until ISO `expiry`. |
| `nearDuplicateThreshold` | `number` | `0.75` | Minimum Jaccard description token similarity flagging `NEAR_DUPLICATE_SKILL`. |
| `repeatedToolThreshold` | `number` | `3` | Minimum observed tool frequency without a skill/workflow mapping flagging `OBSERVED_REPEATED_OPERATION`. |

### 3. Validation & Failure Semantics

- **Dangling refs & frontmatter:** Missing `SKILL.md` frontmatter (`name`, `description`) emits `MISSING_SKILL_FRONTMATTER`; missing relative file/script paths emit `DANGLING_PATH_REF`; unknown `build-once-agentic <cmd>` invocations emit `DANGLING_CLI_REF`.
- **Stale pins & hygiene:** Version mismatch against `canonicalPins` emits `STALE_PIN`. Missing index/task links emit `UNINDEXED_SKILL`, `ORPHAN_SKILL`, or `UNMAPPED_TASK_OR_WORKFLOW`. Similar skill descriptions or normalized names emit `NEAR_DUPLICATE_SKILL`.
- **Install checksum drift & protected boundary:** `checkInstallTargetDrift` compares SHA-256 hashes read-only and emits `INSTALL_CHECKSUM_DRIFT` on missing or drifted files. Protected settings (`~/.gemini/settings.json`, `~/.gemini/antigravity/settings.json`, `~/.gemini/antigravity-cli/settings.json`, `~/.gemini/config/config.json`, `~/.config/opencode/opencode.json`) are never read or mutated.
- **Exemptions:** Missing `target`/`owner`/`reason`/`expiry` emits `INVALID_EXEMPTION`. Past-due `expiry` emits `EXPIRED_EXEMPTION`, removes suppression, and fails `enforce` mode (`exit 1`).

---

## Inventory & Drift Checks (`#196`)

Each discovered artifact normalizes to `AgentToolingRecord`:

`{ id, kind: 'skill'|'tool'|'task'|'workflow', sourcePath, entryPoints, referencedPaths, pins, installTargets, mappedTasks, status, lastAudit }`

Programmatic consumers import from `@build-once-spa/agentic/inventory` (source: [`../src/inventory/index.ts`](../src/inventory/index.ts), schema: [`../src/inventory/types.ts`](../src/inventory/types.ts)).

---

## Pre-Edit Approval Guardrails (`#248`)

`evaluatePreEditApproval` from `@build-once-spa/agentic/guardrails` ([`../src/guardrails/index.ts`](../src/guardrails/index.ts), types: [`../src/guardrails/types.ts`](../src/guardrails/types.ts)) provides deterministic tool/permission-layer gating:

- **Default-deny mutations:** `write`, `edit`, `delete`, `rename`, and non-read-only `execute` operations require a `ScopedApprovalToken` (`approved: true`, `!rejected`, `!used`, unexpired `expiresAt`, matching `scope.actions`, exact normalized `scope.paths`, and matching `expectedTargetHashes` when supplied).
- **Read-only questions never mutate:** Prompts classified as `read-only-question` (e.g., `"are follow up changes recorded in HANDOFF.md?"`) always block state-changing calls (`READ_ONLY_QUESTION_BLOCKS_MUTATION`) and emit a `proposedPreview` (`paths`, `summary`, `risk`) awaiting explicit human approval.
- **Protected out-of-git state:** `isProtectedOutOfGitPath` flags `HANDOFF.md`, `.ai/**`, memory/context files, adapters (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/**`), skills (`*/SKILL.md`), hooks, and config files (`*.config.ts`, `settings.json`, `opencode.json`).
- **Fail-open only on malformed payloads:** Missing/non-object payloads or missing `toolName` return `MALFORMED_PAYLOAD_FAIL_OPEN`; all well-formed mutating calls fail closed.
- **Audit trail & recovery:** Every decision returns `auditEntry` (`timestamp`, `decision`, `code`, `toolName`, `action`, `targetPaths`, `protectedOutOfGit`, `protectedCategories`, `approver`, `beforeHashes`, `afterHashes`, `reason`). Rejected or stale-hash proposals leave target files byte-identical and require a fresh scoped token before retry.

---

## Exported Interfaces & Functions

- **`@build-once-spa/agentic/inventory` (`./inventory`):** `scanAgentToolingInventory`, `runInventoryDriftChecks`, `auditAgentTooling`, `formatAgentToolingReport`, `parseAgentToolingConfig`, `checkInstallTargetDrift`, `consumeObserveLedgerUsage`, `parseSkillFrontmatter`, `extractPathsFromText`, `extractPinsFromText`, `extractCliCommandsFromText`, `KNOWN_AGENTIC_CLI_COMMANDS`, `DEFAULT_NEAR_DUPLICATE_THRESHOLD`.
- **`@build-once-spa/agentic/guardrails` (`./guardrails`):** `evaluatePreEditApproval`, `classifyPromptIntent`, `isProtectedOutOfGitPath`, `isReadOnlyShellCommand`.
- **Primary Types:** `AgentToolingRecord`, `AgentToolingAuditConfig`, `AgentToolingAuditReport`, `AgentToolingFinding`, `AgentToolingExemption`, `PreEditGuardInput`, `PreEditGuardResult`, `ScopedApprovalToken`, `ApprovalAuditEntry`.

---

## CLI Flags & Exit Codes

| Command | Flags | Exit Codes |
| :--- | :--- | :--- |
| `build-once-agentic audit-agent-tooling` | `--root <dir>`, `--config <path>`, `--format json\|markdown`, `--json`, `--compact`, `--dry-run`, `--severity off\|warn\|enforce` | `0` clean / `off` / `warn` · `1` findings or drift in `enforce` mode · `2` usage/config error |

---

## Where to Go Next

- [Package README →](../README.md)
- [Portable AI Context Contract →](../../../docs/reference/agentic-context-contract.md)
