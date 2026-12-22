<div align="center">

# `@build-once-spa/agentic`

**Model-agnostic agentic engineering CLI and programmatic API: portable AI context packs (`AGENTS.md` / `CLAUDE.md` / `GEMINI.md`), deterministic drift/budget/safety checks, and cross-model session handoffs.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-brightgreen.svg)](../../.nvmrc)
[![Zero Framework](https://img.shields.io/badge/Dependencies-Governance_Core-0ea5e9.svg)](../governance/README.md)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Quickstart →**](#quickstart) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**CLI Commands & Exit Codes →**](#cli-commands-flags--exit-codes) · [**Migration from `build-once-gov context` →**](#migration-from-build-once-gov-context)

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

`@build-once-spa/agentic` loads the repository's `aiContext` configuration through `loadGovernanceConfig(rootDir, explicitPath?)`.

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
| `aiContext.sourceDir` | `string` | `'.ai'` | Replace | Directory holding `core.md`, `modules/*.md`, and `environment.md`. |
| `aiContext.targets` | `readonly { kind: 'agents-md' \| 'claude-md' \| 'gemini-md'; path: string }[]` | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Replace | Generated adapter files synced from `.ai/core.md` and module index. |
| `aiContext.budgets.alwaysLoadedBytes` | `number` | `16384` | Replace | Hard UTF-8 byte ceiling for always-loaded L0 adapter files (`RFC-006`). |
| `aiContext.budgets.moduleBytes` | `number` | `12288` | Replace | Soft UTF-8 byte budget per on-demand `.ai/modules/*.md` file. |
| `aiContext.rfc.ref` | `string \| undefined` | `rfcScore.rfcRef` | Replace | Pinned RFC manifest tag/ref stamped into generated adapters. |
| `aiContext.rfc.manifestPath` | `string \| undefined` | `undefined` | Replace | Optional local `rfc-manifest.json` path for offline pin resolution. |
| `aiContext.handoff.path` | `string` | `'.ai/handoff.md'` | Replace | Volatile session handoff ledger path (automatically `.gitignore`d by `init`). |
| `aiContext.envFactStaleDays` | `number` | `90` | Replace | Age threshold (days) before `verifiedAt` facts in `environment.md` warn as stale. |

### Exported Interfaces & Functions

All interfaces are exported from `@build-once-spa/agentic` (`src/index.ts`):
- **Config & Context API:** `defineAgenticConfig`, `loadGovernanceConfig`, `initContext`, `syncContext`, `checkContext`, `buildHandoff`, `writeHandoff`, `probeGitState`, `loadContextSources`, `renderContextBody`, `renderForKind`, `resolveRfcPin`, `pinFromManifest`, `buildContextReport`, `formatContextReport`.
- **CLI API:** `runAgenticCli`, `dispatchAgenticCli`, `parseAgenticFlags`, `createAgenticServices`, `handleAgenticContext`, `AGENTIC_CLI_USAGE`, `AGENTIC_CLI_VERSION`.
- **TypeScript Contracts:** `AiContextConfig`, `ContextSources`, `ContextModule`, `EnvironmentFact`, `ContextFinding`, `ContextFindingCode`, `ContextFindingSeverity`, `ContextReport`, `RenderedTarget`, `RfcPin`, `ManifestLoader`, `HandoffProbe`, `AgenticCliEvent`, `AgenticCliFlags`, `AgenticCliResponse`, `AgenticCliServices`.

---

## CLI Commands, Flags & Exit Codes

| Command | Flags | Exit Codes |
| :--- | :--- | :--- |
| `build-once-agentic context init` | `--root <dir>`, `--config <path>`, `--force`, `--dry-run`, `--json` | `0` ok · `2` usage/config error |
| `build-once-agentic context sync` | `--root <dir>`, `--config <path>`, `--dry-run`, `--report`, `--json` | `0` ok · `2` missing `.ai/core.md` or config error |
| `build-once-agentic context check` | `--root <dir>`, `--config <path>`, `--report`, `--json` | `0` ok (`0` errors) · `1` drift/budget/safety findings · `2` usage/config error |
| `build-once-agentic context handoff` | `--root <dir>`, `--config <path>`, `--notes <file>`, `--dry-run`, `--json` | `0` ok · `2` missing notes file or config error |
| `build-once-agentic version` / `--version` | — | `0` ok |
| `build-once-agentic help` / `--help` | — | `0` ok |

---

## Migration from `build-once-gov context`

Per `RFC-001 §7.4` (Backwards Compatibility & Planned Sunset):

| Stage | Command | Status |
| :--- | :--- | :--- |
| **Canonical (`0.1.0+`)** | `build-once-agentic context <init\|sync\|check\|handoff>` | Active, zero deprecation warnings. |
| **Deprecated Alias (`0.1.x`)** | `build-once-gov context <init\|sync\|check\|handoff>` | Still functional; emits a stderr deprecation notice. |
| **Planned Sunset (`0.2.0`)** | `build-once-gov context` | Scheduled for removal in `@build-once-spa/governance@0.2.0`. |

---

## Where to Go Next

- Topology & sunset ADR: [`../../docs/adr/0001-agentic-package-and-repo-topology.md`](../../docs/adr/0001-agentic-package-and-repo-topology.md)
- Governance CLI & RFC-001 merge gates: [`../governance/README.md`](../governance/README.md)
