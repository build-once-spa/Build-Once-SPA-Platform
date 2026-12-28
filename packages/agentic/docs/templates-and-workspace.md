<div align="center">

# `@build-once-spa/agentic` — Runbook Templates & Workspace Context Schema

**Vendor-neutral model-guide and recurring-task runbook templates (`@build-once-spa/agentic/templates`) plus the declarative multi-repo workspace context schema and generator (`@build-once-spa/agentic/workspace`).**

**Jump to:** [**1. Configuration Types**](#1-configuration-types--interfaces) · [**2. Defaults**](#2-defaults) · [**3. Merge Behavior**](#3-merge-behavior) · [**4. Precedence, Flags & Exit Codes**](#4-precedence-flags-environment-variables--exit-codes) · [**5. Exported Interfaces & Functions**](#5-exported-interfaces--functions)

</div>

---

## Problem Solved

Multi-repository workspaces and team runbooks often duplicate model selection rules, recurring task checklists, and repository dependency maps by hand across Markdown files. Hand-edited guides drift out of sync, leak local workstation paths (`/Users/...`), leave `{{placeholder}}` variables unexpanded, or blow past always-loaded `L0` byte ceilings.

`@build-once-spa/agentic/templates` and `@build-once-spa/agentic/workspace` provide deterministic, strict-typed TypeScript generators with consumer overlays, built-in sanitization, and fail-closed budget/reference checks.

---

## 1. Configuration Types & Interfaces

### `@build-once-spa/agentic/templates` (`#300`)

| Interface | Key Fields | Purpose |
| :--- | :--- | :--- |
| `ModelGuideTemplateConfig` | `title?`, `description?`, `roleTiers?`, `costRoutingRules?`, `extraSections?`, `variables?`, `maxBytes?`, `sanitizeWorkstationPaths?` | Renders vendor-neutral `Planner` / `Executor` / `Mechanical` role tiers and `C0`–`C3` cost-routing rules. |
| `ModelRoleTierOverlay` | `tier` (`'planner' \| 'executor' \| 'mechanical'`), `title?`, `primaryCapabilities`, `defaultModels?`, `guardrails?` | Overrides or extends a role tier entry in the model guide. |
| `ModelCostRoutingRule` | `costClass` (`'C0'..'C3'`), `label`, `allowedDataClasses`, `preferredFor`, `escalationRule` | Overrides or extends a cost-routing rule row. |
| `TaskRunbookTemplateConfig` | `title?`, `description?`, `defaultTasks?`, `tasks?`, `commandOverrides?`, `extraSections?`, `variables?`, `maxBytes?`, `sanitizeWorkstationPaths?` | Renders recurring-task runbooks with task, command, and `{{var}}` overlays. |
| `TaskRunbookEntry` | `id`, `title`, `summary`, `roleTier?`, `commands`, `verification?`, `notes?` | Defines a single recurring task block (`<!-- task:<id> -->`). |
| `RenderedTemplateResult` | `kind`, `markdown`, `bytes`, `maxBytes`, `placeholdersResolved`, `sanitizedPathCount`, `findings`, `ok` | Returned by both template renderers with exact byte count and findings. |
| `TemplateDriftResult` | `ok`, `drifted`, `deterministic`, `findings` | Returned by drift checks comparing current output vs existing Markdown. |

### `@build-once-spa/agentic/workspace` (`#301`)

| Interface | Key Fields | Purpose |
| :--- | :--- | :--- |
| `AiContextWorkspaceConfig` | `name`, `description?`, `maxL0Bytes?`, `maxModuleBytes?`, `repos`, `rules?`, `toolchain?`, `extraCoreBullets?`, `relativeLinks?` | Declarative `aiContext.workspace` topology, rule overlay, and toolchain schema. |
| `WorkspaceRepoEntry` | `id`, `name`, `path`, `role`, `dependsOn?`, `verifyCommand?`, `docsPath?`, `ownerTier?` | Structured repository node with dependency links and verification command. |
| `WorkspaceRuleOverlay` | `id`, `tier` (`'MUST' \| 'SHOULD'`), `summary`, `module?`, `anchor?` | Rule overlay surfaced in generated workspace `core.md`. |
| `WorkspaceGateOverlay` | `id`, `name`, `command`, `stage` (`'pre-edit' \| 'verify' \| 'pre-pr' \| 'post-deploy'`), `required?` | Delivery gate rendered into `modules/toolchain-verification.md`. |
| `WorkspaceGenerateOptions` | `rootDir?`, `outputDir?`, `verifyRelativeLinksOnDisk?`, `write?` | Controls relative link target calculation, disk link checks, and file emission. |
| `WorkspaceGenerationResult` | `ok`, `config`, `files` (`coreMd`, `repoMapFullMd`, `toolchainVerificationMd`), `metrics`, `findings` | Deterministic output, byte metrics, and validation findings. |

---

## 2. Defaults

- **Template Byte Ceiling (`maxBytes`):** `12,288` bytes (`12 KB`) UTF-8 for both `model-guide` and `task-runbook` templates.
- **Workstation Path Sanitization (`sanitizeWorkstationPaths`):** `true` (replaces `/Users/<name>`, `/home/<name>`, and `C:\Users\<name>` with `~`).
- **Default Role Tiers (`DEFAULT_MODEL_ROLE_TIERS`):** `planner`, `executor`, `mechanical`.
- **Default Cost Rules (`DEFAULT_MODEL_COST_RULES`):** `C0` (Local Free), `C1` (Hosted Free), `C2` (Subscription Included), `C3` (PAYG Metered).
- **Default Task Runbook Entries (`DEFAULT_TASK_RUNBOOK_ENTRIES`):** `verify-workspace`, `context-sync-check`, `release-readiness`.
- **Default Runbook Variables (`DEFAULT_TASK_RUNBOOK_VARIABLES`):** `packageManager` (`'npm'`), `typecheckCommand` (`'npm run typecheck'`), `lintCommand` (`'npm run lint'`), `buildCommand` (`'npm run build'`), `testCommand` (`'npm test'`), `contextSyncCommand`, `contextCheckCommand`.
- **Workspace L0 Budget (`DEFAULT_WORKSPACE_L0_MAX_BYTES`):** `8,192` bytes (`8 KB`) for generated workspace `core.md`.
- **Workspace Module Budget (`DEFAULT_WORKSPACE_MODULE_MAX_BYTES`):** `12,288` bytes (`12 KB`) for `modules/repo-map-full.md` and `modules/toolchain-verification.md`.
- **Workspace Toolchain Defaults:** `nodeVersion: '>=22.18'`, `packageManager: 'npm'`, `verifyAllCommand: 'npm run typecheck && npm run lint && npm run build && npm test'`.

---

## 3. Merge Behavior

- **`roleTiers` / `costRoutingRules`:** Keyed by `tier` / `costClass`; consumer entries replace matching built-in defaults in place while preserving deterministic ordering.
- **`tasks` & `commandOverrides`:** `defaultTasks` (or `DEFAULT_TASK_RUNBOOK_ENTRIES`) establishes the base list, `tasks` upserts by `id` (updating matching tasks or appending new tasks), and `commandOverrides[id]` replaces `commands` for that task `id` (emitting `invalid-template-input` if `id` is unknown).
- **`variables`:** Merged as `{ ...DEFAULT_TASK_RUNBOOK_VARIABLES, ...config.variables }` (or `{ ...config.variables }` for model guide). Any remaining `{{key}}` emits an `unresolved-placeholder` error (`ok: false`).
- **`extraSections`:** Sorted deterministically by `(order ?? 100, heading)`.
- **Workspace `repos`, `rules`, `toolchain.gates`:** Preserved in declared dependency/overlay order; duplicate `repos[].id` or unknown `dependsOn` references fail closed (`duplicate-repo-id`, `unknown-dependency`).

---

## 4. Precedence, Flags, Environment Variables & Exit Codes

- **Resolution Precedence (Highest Wins):**
  1. Direct function arguments (`config` / `options` passed by caller)
  2. Consumer overlays (`variables`, `tasks`, `commandOverrides`, `roleTiers`, `costRoutingRules`, `rules`, `toolchain.gates`)
  3. Built-in defaults (`DEFAULT_*` constants)
- **CLI Flags & Environment Variables:** Both `@build-once-spa/agentic/templates` and `@build-once-spa/agentic/workspace` are pure programmatic TypeScript modules with **zero `process.env` reads** and **no dedicated CLI flags**; callers inject all paths and options explicitly.
- **Validation & Exit Behavior (Programmatic Fail-Closed):**
  - Neither module calls `process.exit`; both return structured `{ ok: boolean, findings: ... }` objects.
  - Template error codes: `unresolved-placeholder`, `unsafe-secret`, `workstation-path`, `budget-exceeded`, `non-deterministic`, `invalid-template-input`.
  - Workspace error codes: `invalid-schema`, `duplicate-repo-id`, `unknown-dependency`, `budget-exceeded`, `broken-relative-link`, `workstation-path`, `unsafe-secret`, `hand-typed-pin`.
  - When `options.write` is `true` on `generateWorkspaceContext`, files are written **only** when `ok === true`.

---

## 5. Exported Interfaces & Functions

- **`@build-once-spa/agentic/templates`** ([`../src/templates/index.ts`](../src/templates/index.ts)):
  - Functions: `renderModelGuideTemplate`, `checkModelGuideDrift`, `renderTaskRunbookTemplate`, `checkTaskRunbookDrift`, `sanitizeTemplateText`, `substituteTemplatePlaceholders`, `validateRenderedTemplate`, `checkTemplateDrift`.
  - Constants: `DEFAULT_MODEL_ROLE_TIERS`, `DEFAULT_MODEL_COST_RULES`, `DEFAULT_TASK_RUNBOOK_ENTRIES`, `DEFAULT_TASK_RUNBOOK_VARIABLES`.
  - Types: `ModelGuideTemplateConfig`, `ModelRoleTierOverlay`, `ModelCostRoutingRule`, `TaskRunbookTemplateConfig`, `TaskRunbookEntry`, `TemplateSectionOverlay`, `RenderedTemplateResult`, `TemplateDriftResult`, `TemplateValidationFinding`, `TemplateValidationCode`, `TemplateCostTier`, `TemplateDataClass`.
- **`@build-once-spa/agentic/workspace`** ([`../src/workspace/index.ts`](../src/workspace/index.ts)):
  - Functions: `normalizeWorkspaceConfig`, `validateWorkspaceConfig`, `generateWorkspaceContext`, `checkWorkspaceDeterminism`.
  - Constants: `DEFAULT_WORKSPACE_L0_MAX_BYTES`, `DEFAULT_WORKSPACE_MODULE_MAX_BYTES`.
  - Types: `AiContextWorkspaceConfig`, `NormalizedWorkspaceConfig`, `WorkspaceRepoEntry`, `WorkspaceRuleOverlay`, `WorkspaceGateOverlay`, `WorkspaceCommandEntry`, `WorkspaceRelativeLink`, `WorkspaceToolchainConfig`, `WorkspaceGenerateOptions`, `WorkspaceGeneratedFiles`, `WorkspaceByteMetrics`, `WorkspaceGenerationResult`, `WorkspaceValidationFinding`, `WorkspaceValidationCode`, `WorkspaceRepoTier`, `WorkspaceGateStage`, `WorkspaceFindingSeverity`.

---

## Where to Go Next

- Package overview & CLI commands: [`../README.md`](../README.md)
- Portable AI context reference contract: [`../../../docs/reference/agentic-context-contract.md`](../../../docs/reference/agentic-context-contract.md)
