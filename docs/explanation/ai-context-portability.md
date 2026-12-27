<div align="center">

# AI Context Portability

**One source of truth for AI agent instructions: generated vendor adapters, a hard size budget, pinned RFC versions, and a handoff ledger, all checked by one command.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Build-Once Delivery](https://github.com/build-once-spa/Build-Once-SPA-Platform/actions/workflows/build-once-delivery.yml/badge.svg)](https://github.com/build-once-spa/Build-Once-SPA-Platform/actions/workflows/build-once-delivery.yml)

**Jump to:** [**Problems →**](#the-problems) · [**How it works →**](#how-it-works) · [**Before vs After →**](#before-vs-after) · [**Where not to adopt →**](#where-not-to-adopt) · [**Perspectives →**](#perspectives) · [**Where to Go Next →**](#where-to-go-next)

</div>

---

## Key Terms

| Term | Plain-English meaning |
| :--- | :--- |
| **Always-loaded context (L0)** | The instruction text every model reads at the start of every turn. Bigger means slower, costlier, and more likely to be cut off. |
| **Adapter** | A vendor-named copy of the same instructions (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and so on). Generated, never hand-edited. |
| **RFC pin** | The version of the shared engineering rules an adapter points at. It is read from the RFC manifest so nobody types it by hand. |
| **Handoff ledger (L4)** | A short, throwaway file (gitignored) holding live state: open PRs, decisions, known failures, next steps. |
| **Drift** | A generated file that no longer matches its sources. `context check` fails on it. |

## The problems

These are measured on one real workstation and repo set. Anything not measured is marked `Est. Pending Benchmark`.

1. **Truncation.** A global rules file of 37,488 bytes was loaded by a non-Gemini model and cut with `<truncated 14,490 bytes>`. That is 38.7% of the rules the model never saw; only about 23.0 KB arrived.
2. **Stale, duplicated contracts.** Four of five downstream `AGENTS.md` files pinned RFC versions that were out of date, and there were three overlapping hand-synced copies (37.5 KB, 12.2 KB, and 15.2 KB). Before this feature this repo's `AGENTS.md` said RFC-001 v2.6, RFC-003 v1.5, and RFC-004 v1.0; the pinned manifest `v2.17` describes RFC-001 v2.12, RFC-003 v1.7, and RFC-004 v1.1. That is 3 of 3 verifiable pins stale.
3. **Live state only in chat.** Open PR numbers, branch names, decisions, and known failures lived in conversation summaries and survived `/compact` and model switches poorly.
4. **Rediscovered facts.** Facts like "`rg` is not installed" and "there is no `timeout` on macOS" were relearned by each model.
5. **Hidden cost.** One conversation spawned 70 subagents, each re-reading the always-loaded context.

## How it works

```mermaid
flowchart LR
  S["Base context pack (shared, package asset)<br/>core.md + anchored modules"] --> X["aiContext.extends composition<br/>base cores -> local core; modules/facts merge"]
  A[".ai/core.md (local L0 overlay)"] --> X
  B[".ai/modules/*.md (local on demand)"] --> X
  X --> R["context sync (pure, deterministic)"]
  M["RFC manifest (pin)"] --> R
  R --> G1["AGENTS.md"]
  R --> G2["CLAUDE.md"]
  R --> G3["GEMINI.md"]
  R --> G4[".github/copilot-instructions.md, .cursor/rules/*.mdc, portable profile"]
  C["context check"] -. "drift, budget, pins, paths, secrets" .-> G1
  H["context handoff"] --> L[".ai/handoff.md (gitignored)"]
```

- **Layer model:** normative org rules stay in the pinned `engineering-rfcs` manifest; the shared base pack (`packages/agentic/base-context`, shipped in the package) carries the generic engineering/verification/security/collaboration baseline with anchored on-demand modules; each repo's `.ai/` overlay keeps only repo/personal deltas. Composition is deterministic: base packs in `extends` order, then local sources (local modules win on name collisions), composed output counted against the `16,384 B` global / `8,192 B` workspace budgets, and duplicate rule text/golden hash/anchor validation enforced by tests.

- `build-once-gov context init` scaffolds `.ai/core.md` and `.ai/modules/environment.md` and gitignores the ledger. It never overwrites without `--force`.
- `context sync` renders every configured target with an identical body plus a generated header. RFC pins come from the manifest.
- `context check` exits `0` when clean (warnings do not fail), `1` on findings, `2` on a usage or config error. `--report` prints per-layer bytes and estimated tokens (bytes / 4, labelled an estimate).
- `context handoff [--notes <file>]` writes the 7-section ledger: in-flight work, pending decisions and owner, decisions made, known failures and workarounds, verified environment facts delta, next steps, never-do constraints.

The full config schema is in the [governance README](../../packages/governance/README.md#aicontext-aicontextconfig).

## Before vs After

Assumptions: solo principal plus agents, $135/hr blended rate, one platform repo measured; ecosystem numbers extrapolate nothing.

| Dimension | Before (status quo) | After (this feature) |
| :--- | :--- | :--- |
| Platform `AGENTS.md` size | 3,631 B, hand-edited | 5,613 B always-loaded total (34% of the 16,384 B budget), generated from shared base pack + local overlay |
| RFC pins | 3 of 3 verifiable pins stale | read from manifest `v2.17`, 0 hand-typed (check rejects them) |
| Vendor adapters | 1 (`AGENTS.md`) | 3 generated (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`), 0 drift |
| Truncation risk | none detected here, 38.7% loss measured on the 37.5 KB global file | hard gate at 16,384 B |
| Maintenance time per rules change | `Est. Pending Benchmark` | `Est. Pending Benchmark` |
| Dollars per month | `Est. Pending Benchmark` | `Est. Pending Benchmark` |

Cost dimensions this touches (11 in total, defined in RFC-006): always-loaded tokens, prompt-cache churn, subagent reloads, rediscovery, quota and rate-limit idle time, serial wall-clock, human attention, rework from regressions, CI reruns and flakes, compaction rework, and handback overhead.

## Where not to adopt

- **Tiny repos with one short `AGENTS.md`** (a few hundred bytes, one tool). The generator adds a `.ai/` directory and a CI step for no measurable gain.
- **Repos that must keep a vendor-specific hand-written file** with content that cannot be shared across vendors. Put that content in a `custom` target or keep it out of the pack.
- **Teams without a shared RFC manifest.** Pinning still works against a local manifest, but the benefit is smaller.

## Perspectives

| Role | What they get | What they should watch |
| :--- | :--- | :--- |
| Designer | Consistent agent behaviour on UI rules across tools | Visual rules still need their own tests |
| Staff Engineer | One edit, many adapters, drift caught in CI | Keep `core.md` small; push detail into modules |
| EM / PM | Fewer "the agent ignored the rule" incidents | Adoption order across repos (parent issue tracks it) |
| CTO | A budgeted, auditable context layer | Planned promotion of the budget rule to `MUST` after adoption |
| CEO | Lower rework risk when switching AI vendors | No dollar figure is claimed until benchmarked |
| Academic Researcher | A falsifiable invariant (bytes delivered vs bytes authored) | Token counts are estimates (bytes / 4) |

## Where to Go Next

- [Governance README: `aiContext` data contract](../../packages/governance/README.md#aicontext-aicontextconfig)
- [Governance DEMO: real captured `context` output](../../packages/governance/DEMO.md#5-portable-ai-context-context-initsynccheckhandoff)
- [Platform README](../../README.md)
