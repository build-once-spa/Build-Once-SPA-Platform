<div align="center">

# ADR-0001: Agentic Package Placement, Private Context Data Repo & Cross-Repo Topology

**Architectural decision record separating reusable `@build-once-spa/agentic` orchestration from private personal AI context data (`ai-context`) and establishing the 7-repo ecosystem boundary.**

[![Status: Accepted](https://img.shields.io/badge/Status-Accepted-22c55e.svg)](#1-problem-statement)
[![RFC-006](https://img.shields.io/badge/Spec-RFC--004%20%2F%20RFC--006-0ea5e9.svg)](#1-problem-statement)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**🏛️ Domain Model →**](../explanation/architecture-and-domain-model.md) &nbsp;·&nbsp; [**🤖 AI Playbook →**](../how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**📦 Agentic README →**](../../packages/agentic/README.md)

</div>

- **Status:** Accepted (signed off 2026-12-21)
- **Date:** 2026-12-22
- **Related Issues:** `#58` (A1), `#59` (A2), `#61` (A4)
- **Governing Specs:** `RFC-001 §7.4` (Backwards Compatibility & Planned Sunset), `RFC-004 §3.2` (Privacy Egress Guard), `RFC-006` (Portable AI Context)

---

## 1. Problem Statement

As agentic engineering capabilities expanded (portable AI context packs, cross-model handoff ledgers, cost/freedom-aware model routing, and future observability/tool-floor controls), three structural ambiguities emerged:

1. **Fragmented Ownership & Stale Scaffolds:** Temporary worktrees (`bos-aictx`) and an early local scaffold (`ai-context`) blurred where executable agentic tooling belongs versus where personal/private AI rules live.
2. **Governance Scope Creep:** `build-once-gov context` was initially placed inside `@build-once-spa/governance`, conflating CI merge-gate enforcement with developer-facing agentic workflows (context sync, handoffs, routing, MCP profiles).
3. **Repository Consolidation Questions:** Maintaining multiple npm-publishing repositories (`build-once-spa-platform`, `shared-browser-client-components`, plus a potential standalone `agentic-coding` repo) and two documentation hubs (`engineering-rfcs` and `ComputerScienceGuide`) raised whether consolidating them into fewer repositories would reduce maintenance cost.

---

## 2. Options Evaluated

### 2.1 Agentic Tooling & npm-Publishing Repository Topology

| Option | Topology | CI & Release Cost | Boundary Fidelity | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Option A (Selected)** | `@build-once-spa/agentic` inside `build-once-spa-platform`; `ai-context` as a **zero-code private data repo**; `shared-browser-client-components` remains the product UI library (`@openwebclient/*`). | **Lowest** — reuses existing Changesets, `@build-once-spa/npm-publisher` topological publishing, RFC-001 lint, and coverage gates (**~45–90 eng-hrs/yr saved** vs. maintaining a 4th CI/release pipeline). | **High** — separates public developer tooling (`build-once-spa-platform`), public product UI (`openwebclient`), and private personal rules/prompts (`ai-context`). | **Accepted** |
| **Option B** | Standalone `agentic-coding` repository publishing `@build-once-spa/agentic` independently. | **High** — duplicates CI workflows, Changesets config, npm OIDC provenance setup, and cross-repo semver coordination. | **Medium** — splits developer-platform packages across two repos with identical build/release lifecycles. | Rejected |
| **Option C** | Single mega `shared-packages` monorepo merging `build-once-spa-platform` and `shared-browser-client-components`. | **Medium-High** — one-time migration cost, coupled release graphs, mixed browser/TV bundle budgets (`bench:tv <= 35 KB`) with Node CLI tooling. | **Low** — blurs distinct OSS brand/product boundaries (`@build-once-spa/*` platform vs. `@openwebclient/*` media/UI components). | Rejected |

### 2.2 `engineering-rfcs` vs. `ComputerScienceGuide` Consolidation

| Option | Impact on Downstream CI & Invariants | Verdict |
| :--- | :--- | :--- |
| **Keep Separate (Selected)** | Preserves immutable tag-pinned `docUrl`s (`bbcawodu/engineering-rfcs/blob/v2.x/...`) referenced in `rfc-manifest.json` across downstream CI pipelines (GitHub has no cross-repo tag redirect) and preserves the **Guide Isolation** boundary forbidding `ComputerScienceGuide` from referencing platform, shared, or composer repos. An optional read-only unified docs portal can aggregate both later without moving Git history. | **Accepted** |
| **Merge into One Repo** | Breaks historical tag URLs in `rfc-score` scorecards and violates Guide Isolation. | Rejected |

---

## 3. Architectural Decision & Dependency DAG

```mermaid
flowchart LR
  subgraph Platform["build-once-spa-platform (Developer Tooling Monorepo)"]
    Gov["@build-once-spa/governance (Layer 0)"]
    Agentic["@build-once-spa/agentic (Layer 1)"]
    Deploy["@build-once-spa/deploy-cli (Layer 1)"]
    Agentic --> Gov
    Deploy --> Gov
  end

  subgraph PrivateData["bbcawodu/ai-context (Private Zero-Code Data Repo)"]
    Rules[".ai/core.md + .ai/modules/*.md"]
  end

  subgraph ProductUI["shared-browser-client-components (@openwebclient/*)"]
    UIKit["@openwebclient/ui-kit + Web Components"]
  end

  PrivateData -->|"consumes CLI"| Agentic
```

1. **Strict 1-Way Acyclic DAG (`agentic -> governance`):** `@build-once-spa/agentic` depends on `@build-once-spa/governance` (`^0.1.8`, already published on npm), matching `@build-once-spa/deploy-cli`. `@build-once-spa/governance` **never** imports `@build-once-spa/agentic`, guaranteeing `RFC-001` `no-cycles` compliance and clean topological publishing via `@build-once-spa/npm-publisher`.
2. **Zero-Code Private `ai-context`:** Personal rules, modules, and runbooks remain in private `bbcawodu/ai-context`, consuming published `@build-once-spa/agentic` / `@build-once-spa/governance` CLIs rather than duplicating framework code.

---

## 4. Backwards Compatibility & Planned Sunset (`RFC-001 §7.4`)

| Phase | Target Release | Behavior |
| :--- | :--- | :--- |
| **1. Expand & Deprecate** | `@build-once-spa/agentic@0.1.0` + `@build-once-spa/governance@0.1.x` | Ship canonical `build-once-agentic context <init\|sync\|check\|handoff>` and programmatic exports. Keep `build-once-gov context` working identically while emitting a stderr deprecation notice (`sunsetVersion: '0.2.0'`). |
| **2. Migrate** | Downstream repos (`ai-context`, platform scripts) | Switch `context:sync` / `context:check` invocations to `build-once-agentic context`. |
| **3. Sunset** | `@build-once-spa/governance@0.2.0` | Remove the deprecated `build-once-gov context` alias and `governance/src/context` bridge once consumers run on `@build-once-spa/agentic`. |

---

## 5. Where to Go Next

- Package documentation & CLI contract: [`../../packages/agentic/README.md`](../../packages/agentic/README.md)
- Portable AI context architecture: [`../explanation/ai-context-portability.md`](../explanation/ai-context-portability.md)
