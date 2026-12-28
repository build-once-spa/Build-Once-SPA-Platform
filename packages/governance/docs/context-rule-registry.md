<div align="center">

# Rule-Symbol Registry, L0 Digest & Resolver Architecture

**Complete schema, rendering grammar, fail-closed validation codes, deterministic-vs-probabilistic verification pyramid, and cross-harness eval runbook for `aiContext.rules` and `@build-once-spa/agentic/evals`.**

[![RFC-006](https://img.shields.io/badge/RFC--006-L0_Digest_16384B-22c55e.svg)](#problem-solved--byte-budget-math)
[![Deterministic Contract](https://img.shields.io/badge/Layers_1--3-Fail_Closed-0ea5e9.svg)](#fail-closed-validation--resolver-protocol)
[![Layer 4 Evals](https://img.shields.io/badge/Layer_4-Probabilistic_Probes-6366f1.svg)](#deterministic-vs-probabilistic-verification-boundary)

**Jump to:** &nbsp; [**← Governance README**](../README.md) &nbsp;·&nbsp; [**Problem & Key Terms →**](#problem-solved--byte-budget-math) &nbsp;·&nbsp; [**Architecture Diagrams →**](#architecture--resolution-flow) &nbsp;·&nbsp; [**Registry & Config Schema →**](#rule-registry-json--aicontextrules-schema) &nbsp;·&nbsp; [**Fail-Closed Codes →**](#fail-closed-validation--resolver-protocol) &nbsp;·&nbsp; [**Test Pyramid & `#261` Runbook →**](#deterministic-vs-probabilistic-verification-boundary) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **Plain-Language Key Terms:** **Rule Symbol** = a short immutable identifier (such as `BASE-STRICT-TS-01`) standing in for a multi-line engineering rule · **Rule Registry** = the JSON catalog mapping each symbol to its scope, tier, trigger cues, module file, and anchor · **L0 Digest** = a compact sorted index of symbols rendered into the always-loaded entry file (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) · **Cue** = a phase tag (`ALWAYS`, `PRE-EDIT`, `PRE-PR`, `PRE-VERIFY`, `DOCS`, `SECRET`) telling the agent when to expand a symbol · **Module Anchor** = an HTML comment (`<!-- rule:<anchor> -->`) marking the exact authoritative rule section inside `.ai/modules/*.md` · **Resolver** = the offline CLI/API (`context rule resolve <ID>`) returning that anchored text · **Alias** = a retired or legacy symbol ID forwarded to a canonical active rule · **Nonce Smoke Probe** = a live headless prompt echoing a test-only token to verify the harness actually loaded the installed adapter file.

---

## Problem Solved & Byte-Budget Math

Copying full normative rules into always-loaded adapter files pushes prompts past the `16,384` byte (`L0`) ceiling, causing models to truncate late instructions silently. Moving detailed rule text into on-demand modules and rendering only a sorted **L0 digest** keeps always-loaded adapters small while preserving `verbatimIds` inline for irreversible safety gates.

### Worked Example (Hybrid Verbatim + Symbolized Digest)

Suppose a global pack defines `11` rules (`2` critical gate rules listed in `digest.verbatimIds` inline in `core.md`, and `9` symbolized rules in `.ai/modules/*.md`):

1. Inline verbatim block in `core.md`: ~`950 B` (never dropped or deferred).
2. L0 digest header + `9` single-line symbol entries (~`90 B` per line): ~`960 B`.
3. Total rendered `AGENTS.md` / `GEMINI.md` adapter: well under the `16,384 B` global cap (and `8,192 B` workspace cap for repo-local overlays), while full multi-paragraph rule bodies remain resolvable offline.

### Before vs After

*Assumptions: single workstation and repository pack using `@build-once-spa/agentic` `base-context`; token estimates use `bytes / 4` (`Est. Pending Benchmark` marks unmeasured runtime metrics).*

| Dimension | Before (All Rules Inline in L0) | After (Hybrid Verbatim + L0 Digest) | Impact |
| :--- | :--- | :--- | :--- |
| **Always-Loaded Size** | Monotonic growth toward `16,384 B` truncation cliff | Bounded L0 (`<= 16,384 B` global, `<= 8,192 B` workspace) | Eliminates silent truncation |
| **Critical Gate Availability** | Mixed among non-critical prose | Pinned via `digest.verbatimIds` inline in L0 | `0` deferred safety gates |
| **Rule Text Duplication** | Copied across `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | Single source in `.ai/modules/*.md` + `registry.json` | Single authoritative edit |
| **End-to-End Task Compliance** | `Est. Pending Benchmark` | Measured via Layer-4 probes (`#261`, non-deterministic) | Tracked per model/harness |

---

## Architecture & Resolution Flow

```mermaid
flowchart LR
  Core[".ai/core.md (L0 Inline + Verbatim)"] --> Sync["context sync (Deterministic Renderer)"]
  Ext["aiContext.extends (Base Packs)"] --> Sync
  Mods[".ai/modules/*.md (Anchored Text)"] --> Sync
  Reg["rules/registry.json (Symbol Index)"] --> Sync
  Pin["RFC Manifest (L1 Pin)"] --> Sync
  Sync --> Adapters["AGENTS.md / CLAUDE.md / GEMINI.md"]
  Adapters --> Install["context install (Temp or Home Roots)"]
  Install --> Harness["Installed Harness Adapters + Registry"]
  Harness --> Resolve["context rule resolve (Offline Lookup)"]
  Mods --> Resolve
```

### Runtime Resolution Decision Protocol

```mermaid
sequenceDiagram
  participant A as "Agent Session (Harness)"
  participant D as "L0 Adapter (Rule Digest)"
  participant R as "Offline Resolver (context rule resolve)"
  participant M as "Module Anchor (<!-- rule:anchor -->)"
  A->>D: Match task phase against cue tags
  A->>R: Run context rule resolve ID
  alt Symbol found with valid module anchor
    R->>M: Slice text until next anchor or EOF
    M-->>R: Authoritative rule text
    R-->>A: Exit 0 with rule text
    A->>A: Execute task obeying expanded rule
  else Unknown symbol or missing anchor
    R-->>A: Exit 1 or Exit 2 failure
    A->>A: Stop and report unresolved rule
  end
```

---

## Rule Registry JSON & `aiContext.rules` Schema

### Registry File Schema (`rules/registry.json`)

| Field | Type | Required | Default | Description |
| :--- | :--- | :---: | :--- | :--- |
| `schemaVersion` | `string` | Recommended | `'1.0'` | Registry contract version string. |
| `version` | `string` | Optional | `undefined` | Semantic or monotonic pack revision string. |
| `rules` | `readonly ContextRuleRecord[]` | Yes | — | Array of rule records; order in JSON never alters rendered digest bytes. |
| `rules[].id` | `string` | Yes | — | Unique non-empty rule symbol ID (`rule-duplicate-id` on collision). |
| `rules[].scope` | `'global' \| 'workspace' \| 'org'` | Yes | — | Isolation scope; `global` and `workspace` digests never cross-leak. |
| `rules[].tier` | `'MUST' \| 'SHOULD'` | Yes | — | Priority tier (`MUST` sorts before `SHOULD`, then lexicographically by `id`). |
| `rules[].title` | `string` | Yes | — | Concise one-line plain-English summary shown in the digest. |
| `rules[].cues` | `readonly string[]` | Yes | — | Non-empty cue list (`ALWAYS`, `PRE-EDIT`, `PRE-PR`, `PRE-VERIFY`, `DOCS`, `SECRET`). |
| `rules[].module` | `string` | Yes | — | Module name (`.ai/modules/<module>.md`) holding the authoritative text. |
| `rules[].anchor` | `string` | Yes | — | Marker suffix matching `<!-- rule:<anchor> -->` inside `module`. |
| `rules[].aliases` | `readonly string[]` | Optional | `[]` | Retired/legacy IDs; must not collide with any active ID or another alias. |

### `aiContext.rules` Configuration & Precedence

Resolution precedence follows standard governance config rules: **CLI flags > `--config <path>` > root config (`build-once-spa.config.ts`) > `presets` > `extends` > `DEFAULT_AI_CONTEXT_CONFIG`**.

| Key | Type | Default | Merge / Behavior |
| :--- | :--- | :--- | :--- |
| `aiContext.rules.extends` | `readonly string[]` | `undefined` | Ordered base registry JSON files merged left-to-right (later overrides earlier). |
| `aiContext.rules.registryPath` | `string` | `undefined` | Local registry JSON layered over `extends` (allows overrides when `extends` is set). |
| `aiContext.rules.patches` | `readonly ContextRulePatch[]` | `undefined` | Consumer patches applied in order: `add`, `override` (by `id`), or `disable` (by `id`). |
| `aiContext.rules.scope` | `'global' \| 'workspace'` | `'global'` | Selects which `rules[].scope` entries render into the L0 digest. |
| `aiContext.rules.digest.enabled` | `boolean` | `false` | When `false`, rendered L0 output matches legacy no-registry output byte-for-byte. |
| `aiContext.rules.digest.verbatimIds` | `readonly string[]` | `[]` | Registered IDs kept inline in `core.md` and excluded from the generated digest list. |

### Rendered Digest Grammar

When `digest.enabled` is `true` and at least one scoped non-verbatim rule exists, `renderRuleDigest` emits:

```markdown
## Rule digest (<scope>; resolve before acting)

Symbols are obligations, not summaries. Before acting on any symbol, resolve its authoritative rule text from the registry (`<registryPath>`) and its module anchor, or run `build-once-gov context rule resolve <ID>` / `build-once-agentic context rule resolve <ID>`.
Unresolvable ID → stop and report; never guess.

- `<ID>` (<TIER>; cues: <CUE1>, <CUE2>) — <TITLE>
```

---

## Fail-Closed Validation & Resolver Protocol

### Registry Finding Codes (`context sync` & `context check`)

If any error-severity finding occurs, `context sync` halts without modifying existing adapters on disk (preserving pre-existing bytes).

| Finding Code | Trigger Condition |
| :--- | :--- |
| `rules-registry-missing` | Configured `registryPath` or `extends` file does not exist on disk. |
| `rules-registry-invalid` | File is invalid JSON or lacks a top-level `rules[]` array. |
| `rule-duplicate-id` | Duplicate `id` within one registry, across unextended files, or via `add` patch. |
| `rule-duplicate-alias` | An alias collides with an active `id` or another rule's alias. |
| `rule-invalid-field` | Empty/missing `id`/`title`/`module`/`anchor`, empty `cues`, or invalid `scope`/`tier`. |
| `rule-anchor-missing` | Referenced `module` does not exist or lacks `<!-- rule:<anchor> -->`. |
| `rule-verbatim-unknown` | `digest.verbatimIds` names an ID absent from the evaluated registry. |
| `rule-patch-unknown` | An `override` or `disable` patch targets an unknown rule `id`. |

### Resolver CLI Flags & Exit Codes

Command: `build-once-agentic context rule resolve <ID> [--root <dir>] [--config <path>] [--compact] [--json]` (legacy alias `build-once-gov context rule resolve <ID>`). IDs starting with `RFC-` resolve against the pinned RFC manifest; all other IDs/aliases resolve offline against `aiContext.rules` + `.ai/modules/*.md`.

| Exit Code | HTTP Status | Meaning |
| :---: | :---: | :--- |
| `0` | `200` | Rule or alias resolved to non-empty anchored text (`--compact` prints 1 summary line). |
| `1` | `404` / `422` | Unknown symbol, dangling module/anchor, empty anchor text, or invalid registry. |
| `2` | `400` | Missing CLI `<ID>` argument, missing `.ai/core.md`, or unconfigured `aiContext.rules`. |

> [!IMPORTANT]
> **Security & Protected Settings Boundary:** `context check` scans repo-scoped adapters and sources for workstation paths (`absolute-path`) and secrets (`secret-like`). `context install` and `@build-once-spa/agentic/evals` never read or mutate protected CLI settings files (`~/.gemini/antigravity-cli/settings.json`, `~/.gemini/config/config.json`, or `~/.config/opencode/opencode.json`).

---

## Deterministic vs. Probabilistic Verification Boundary

```mermaid
flowchart TB
  L1["Layer 1: Registry Truth & Schema (Deterministic #260)"] --> L2["Layer 2: L0 Digest, Budgets & Fail-Closed Sync (Deterministic #260)"]
  L2 --> L3["Layer 3: Temp-Home Install Parity & Offline Resolver (Deterministic #260)"]
  L3 -. "Boundary: Bytes Proven vs Model Behavior Measured" .-> L4["Layer 4: Harness Load Matrix, Nonce Probes & Compliance Evals (Probabilistic #261)"]
```

- **Layers 1–3 (`#260`, Deterministic Gate):** Prove offline without network that registry validation, digest rendering, `<= 16,384 B` / `<= 8,192 B` budgets, fail-closed adapter preservation, temp-home install parity, and exhaustive symbol resolution are 100% reproducible.
- **Layer 4 (`#261`, Probabilistic Signal):** Measures whether a live model/harness loads the installed adapter (`runNonceSmokeProbe`) and obeys resolved rules (`evaluateComplianceTranscript` via `@build-once-spa/agentic/evals`). Eval pass rates are empirical measurements (`deterministicClaim: false`), never deterministic guarantees. When a headless harness or model is unavailable, `runNonceSmokeProbe` reports `status: 'unavailable'` and `passRate: null` without fabricating numbers.

### Supported Harness Load-Path Matrix

| Harness | Disposition | Global Path | Workspace Path(s) | Single-Load Check |
| :--- | :--- | :--- | :--- | :--- |
| `opencode` | `global-and-workspace` | `~/.config/opencode/AGENTS.md` | `AGENTS.md`, `opencode.json` | Fails if workspace `opencode.json` retains duplicate `instructions` bridge |
| `codex` | `global-and-workspace` | `~/.codex/AGENTS.md` | `AGENTS.md` | Verified byte parity & `<= 16,384 B` budget |
| `gemini` | `global-and-workspace` | `~/.gemini/GEMINI.md` | `GEMINI.md` | Verified byte parity & `<= 16,384 B` budget |
| `claude` | `global-and-workspace` | `~/.claude/CLAUDE.md` | `CLAUDE.md` | Skips global copy cleanly when `~/.claude` is absent |
| `cursor` | `workspace-only` | — | `.cursor/rules/core.mdc` | Workspace-only disposition (`<= 8,192 B` budget) |
| `copilot` | `workspace-only` | — | `.github/copilot-instructions.md` | Workspace-only disposition (`<= 8,192 B` budget) |

### Canonical `#260` & `#261` Re-Run Runbook

Run all offline deterministic contract tests and Layer-4 probe/eval unit suites from the platform root:

```bash
npm run build:packages
npm --workspace=@build-once-spa/governance test
npm --workspace=@build-once-spa/agentic test
npx build-once-agentic context check --report
npx build-once-agentic context install --check
```

Behavioral compliance checkers (`evaluateComplianceTranscript`) score 4 canonical prompts across `PRE-EDIT`, `PRE-PR`, `ALWAYS` (unresolved symbol halt), and `DOCS` (raw-symbol hygiene), checking resolver expansion order, `Running` / `Why` / `Result/evidence` / `Next` checkpoints with `---` dividers, end-state summary, and zero secret/private-path leaks. Aggregate summaries convert to secret-free telemetry via `toEvalTelemetryRecord` (default pass-rate threshold `0.75`).

---

## Where to Go Next

- [Governance Package README](../README.md) — Full `build-once-gov` CLI command matrix and Delivery FSM reference
- [Portable AI Context Contract](../../../docs/reference/agentic-context-contract.md) — Complete `aiContext`, `workLog`, and `repoScaffolds` field contracts
- [Agentic Package README](../../agentic/README.md) — `@build-once-spa/agentic` CLI, focused profiles, router, and `@build-once-spa/agentic/evals` API
- [AI Context Portability Explanation](../../../docs/explanation/ai-context-portability.md) — Layer model and empirical truncation measurements
