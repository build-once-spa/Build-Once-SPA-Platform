<div align="center">

# Reference — Portable AI Context (`aiContext`) & Context Engine Contract

**Complete schema, validation rules, and programmatic API for `aiContext` (`extends`, `rules`, `bundle`, `duplicates`, `coverage`, `hooks`, `install`), `workLog`, and `repoScaffolds` in `build-once-spa.config.ts`.**

[![RFC-006](https://img.shields.io/badge/RFC--006-Portable_AI_Context-22c55e.svg)](#aicontext-schema-aicontextconfig)
[![Budget: 16384B](https://img.shields.io/badge/L0_Cap-16%2C384_Bytes-0ea5e9.svg)](#aicontext-schema-aicontextconfig)

**Jump to:** &nbsp; [**← Governance Config Contract**](./governance-config-contract.md) &nbsp;·&nbsp; [**`aiContext` Schema →**](#aicontext-schema-aicontextconfig) &nbsp;·&nbsp; [**`workLog` & `repoScaffolds` →**](#worklog-and-reposcaffolds-contracts) &nbsp;·&nbsp; [**Programmatic Exports →**](#programmatic-context-engine-exports) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **Plain-Language Key Terms:** **L0 Adapter** = the always-loaded entry file read at session start (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) capped at `16,384` bytes to prevent silent truncation · **Rule Digest** = a compact index of rule symbols rendered into L0 so full normative text stays in on-demand modules · **Anchored Module** = a Markdown section tagged `<!-- rule:<anchor> -->` for deterministic offline lookup.

---

## `aiContext` Schema (`AiContextConfig`)

Single `.ai/` source generating vendor adapters (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, etc.) with `16,384 B` always-loaded budget and manifest RFC pins (canonical CLI: `@build-once-spa/agentic`, deprecated shim `build-once-gov context` sunset `0.2.0`). Background: [`../explanation/ai-context-portability.md`](../explanation/ai-context-portability.md).

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `aiContext.{sourceDir,coreFile,modulesDir,environmentFile}` | `string` | `'.ai'` / `'core.md'` / `'modules'` / `'modules/environment.md'` | Replace | Single-source layout (`L0` core, indexed modules, dated `L3` env facts). |
| `aiContext.extends` | `readonly string[]` | `[]` | Replace | Ordered base context pack directories layered beneath local sources (e.g. `@build-once-spa/agentic/base-context`, bundling all `115` `engineering-rfcs` `v2.61` rules). Base cores concatenate in `extends` order then local (unless `dedupeInheritedCore: true`); modules/facts merge with later/local winning; missing packs or duplicates fail closed (`extends-missing`, `extends-duplicate`). |
| `aiContext.dedupeInheritedCore` | `boolean` | `false` | Replace | When `true`, replaces repeated parent `core.md` prose with a 1-line `extends` pin to preserve `<= 16,384 B` L0 budget headroom. |
| `aiContext.targets` | `readonly { kind, path }[]` | `[{ kind: 'agents-md', path: 'AGENTS.md' }]` | Replace | Generated adapters (`agents-md \| gemini-md \| claude-md \| copilot-instructions \| cursor-rules \| portable-profile \| custom`). |
| `aiContext.budgets.alwaysLoadedBytes` | `number` | `16384` | Replace | Maximum always-loaded UTF-8 bytes per rendered adapter. |
| `aiContext.rfc.{manifestPath,ref}` | `string \| undefined` | `undefined` / `rfcScore.rfcRef` | Replace | Manifest source for generated RFC version pins. |
| `aiContext.handoff.{path,repos,staleEnvDays}` | `string \| string[] \| number` | `'.ai/handoff.md'` / `[]` / `30` | Replace | Volatile `L4` ledger path, tracked repos, and stale-fact warning threshold. |
| `aiContext.rules.{extends,registryPath,patches,scope,digest}` | `AiContextRulesConfig` | `scope: 'global', digest: { enabled: false, format: 'list', verbatimIds: [] }` | Replace | Rule-symbol registry JSON (`id`, `scope`, `tier`, `title`, `cues[]`, `module`, `anchor`, `aliases[]`), ordered `extends` registries, consumer `patches` (`add`, `override`, `disable`), and Strategy A `digest.format: 'cue-index'` (`mustOnlyIds` optional) for compact `<= 16,384 B` L0 rendering of all `115` RFC rules. |
| `aiContext.rules.digest.verbatimIds` | `readonly string[]` | `[]` | Replace | Registered IDs kept verbatim in core and excluded from the generated digest; unknown IDs fail `context check` (`rule-verbatim-unknown`). |
| `aiContext.bundle` | `{ output?, header?, title?, sections[] }` | `null` (disabled); defaults `dist/portable-knowledge.md` | Replace | Declarative portable bundle (`kind: 'file' \| 'directory' \| 'skills'`, `headingTemplate` `{name}`/`{path}`/`{file}`, `stripFrontMatter`). Sanitizes user home paths; fails closed on `source-missing` / `unsafe-output`. Exit `0`/`1`/`2`. |
| `aiContext.duplicates` | `{ roots[], extensions?, minWords?, jaccardThreshold?, ignorePairs?, followSymlinks? }` | `null`; defaults `['.md']`, `12`, `0.85`, `[]`, `false` | Replace | Exact & near (Jaccard `>= jaccardThreshold`) duplicate scan over configured roots; `context check-duplicates` exits `0` clean, `1` findings, `2` invalid config. |
| `aiContext.coverage` | `{ sourceDirs[], sourceExtensions?, archives[], equivalencePath?, tasks?, provenance? }` | `null`; default `['.md']` | Replace | Archive-coverage gate (`context check-coverage`): validates archive leads, equivalence map, core indexing, TASKS headings, and provenance `#fragment` targets. Exit `0`/`1`/`2`. |
| `aiContext.hooks` | `{ git?: { hooksPath, files[] }, agents?: [{ harness, specFile, scriptRoot?, expectedNames[], requiredMatcher?, requiredType?, scriptPaths? }] }` | `null`; agent default `scriptRoot: '.'` | Replace | Hook validation gate (`context check-hooks`): validates git hook existence/executable/active `core.hooksPath` and agent hook JSON schemas, matchers, and scripts. Exit `0`/`1`/`2`. |
| `aiContext.install` | `{ homeDir?, workspaceDir?, requiredSources?, files[], directories?, pointers?, cleanupPaths? }` | `null` (disabled) | Replace | Declarative workstation/workspace adapter, skill, hook, and registry installation targets for `build-once-agentic context install [--check\|--dry-run]`. |

**Validation & Rule Resolver Contracts:**
- **Registry validation (`context check` / `context sync`):** `rules-registry-missing`, `rules-registry-invalid`, `rule-duplicate-id`, `rule-duplicate-alias`, `rule-invalid-field`, `rule-anchor-missing` (`<!-- rule:<anchor> -->`), `rule-verbatim-unknown`, `rule-patch-unknown`; any error fails `context sync` closed (no adapters written) and returns exit `1`.
- **Rule resolver (`context rule resolve <ID>`):** Resolves registry IDs/aliases to anchored module text offline (`--compact` one-line; `--json` structured); `RFC-*` IDs resolve via the pinned RFC manifest. Exit codes: `0` resolved, `1` unknown/dangling/invalid registry, `2` usage/config error.

---

## `workLog` and `repoScaffolds` Contracts

### `workLog` (`false | true | WorkLogConfig`)

| Field | Type | Default | Merge | Contract |
| :--- | :--- | :--- | :--- | :--- |
| `workLog` | `false \| true \| WorkLogConfig` | `true` (detailed, `---`, script links) | Replace/merge | Disjoint setting: `false` disables verbose work-log template baseline; `true` enables defaults; object enables overrides. Unknown keys/invalid types throw `Invalid workLog config`. The RFC-004 Pre-Execution Plan Step Summary stays active even when `false`. |
| `workLog.verbosity` | `'concise' \| 'detailed'` | `'detailed'` | Merge | Detail level of handoff template end-state/checkpoint guidance. |
| `workLog.delimiter` | `string` | `'---'` | Merge | Delimiter instruction between completed checkpoints; `""` omits it. |
| `workLog.requireScriptLinks` | `boolean` | `true` | Merge | Whether template requires clickable executed-script links + summary. |

### `repoScaffolds` (`RepoScaffoldsConfig`)

Deterministic workflow and PR template generation (`build-once-gov repo sync|check`):
- `repoScaffolds.workflows.mergeGate.{runInstall,govCli,nodeVersionFile,nodeVersion}` — when `runInstall: true` and `govCli` is omitted, defaults `gov-cli` to lockfile-backed `npm exec --no -- build-once-gov`; otherwise defaults to `npx --yes @build-once-spa/governance@...`.
- `repoScaffolds.workflows.ticketSync.{runInstall,nodeVersionFile,nodeVersion,govCli}` — opts `ticket-sync.yml` into `reusable-ticket-sync.yml` checkout + `npm ci` (`working-directory: github.workspace`) and defaults `gov-cli` to `npm exec --no -- build-once-gov` when `runInstall: true`.

---

## Programmatic Context Engine Exports

| Module | Export | Contract |
| :--- | :--- | :--- |
| `contextBundle.ts` | `buildContextBundle` / `writeContextBundle` | Pure deterministic bundle render (`file`, `directory`, `skills`), path sanitization, `ContextBundleError` (`source-missing` / `unsafe-output`), and dry-run reporting. |
| `contextDuplicates.ts` | `analyzeContextDuplicates` / `formatContextDuplicateReport` | Deterministic exact/near duplicate scan (`{ ok, scannedFiles, items, exact, near, ignored, jaccardThreshold, pairs }`) and summary formatter. |
| `contextCoverage.ts` | `evaluateContextCoverage` / `formatContextCoverageReport` | Offline lossless-coverage report (`{ ok, checked, missing, problems }`) across archives, equivalence map, core index, TASKS, and provenance. |
| `contextHooks.ts` | `validateContextHooks` / `formatContextHooksReport` | Validates git hooks and agent hook configs/scripts with injectable `readGitHooksPath` for offline tests (`{ ok, checked, problems }`). |
| `contextInstall.ts` | `CONTEXT_HARNESS_INSTALL_TARGETS`, `CONTEXT_REGISTRY_INSTALL_TARGET`, `resolveHarnessInstallTarget`, `resolveRegistryInstallPath`, `computeContextInstallDrift`, `applyContextInstallPlan` | Verified harness target matrix (`opencode`, `codex`, `gemini`, `claude`, `cursor`, `copilot`), portable registry target (`~/.config/ai-context/rules/registry.json`), byte-exact drift computation, and idempotent dry-run/apply engine. |
| `harnessConfig/` | `DEFAULT_HARNESS_CONFIG_REGISTRY`, `createHarnessConfigRegistry`, `isProtectedHarnessSettingsPath`, `assertMutableByActor`, `mineHarnessSettings`, `loadHarnessSetting`, `setHarnessSetting`, `ensureHighVerbosity` | Polymorphic adapter registry across 7 harnesses (`agy`, `gemini-cli`, `opencode`, `claude-code`, `codex`, `cursor`, `copilot`), prototype-safe dot-path read/write, atomic config updates, and strict `'agent'` vs `'user'` boundary blocking reads/writes to `~/.gemini/antigravity-cli/settings.json` and `~/.gemini/config/config.json`. |
| `skills/harnessSkills.ts` | `resolveHarnessSkillsDir`, `installBundledSkillsForHarnesses` | Unified bundled skill directory resolution and idempotent installation/drift-checking delegated to `DEFAULT_HARNESS_CONFIG_REGISTRY`. |

---

## Where to Go Next

- **Status:** Complete `aiContext`, `workLog`, `repoScaffolds`, and context engine contract.
- **Next Logical Steps:** [**← Governance Config Contract**](./governance-config-contract.md) &nbsp;·&nbsp; [**Agentic Package README →**](../../packages/agentic/README.md) &nbsp;·&nbsp; [**AI Context Portability →**](../explanation/ai-context-portability.md)
