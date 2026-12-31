<div align="center">

# Explanation — Architecture & Domain Model (9 Packages, 4 Planes)

**A plain-English mental model of how every package, capability port, live deployment, and governance gate in `Build-Once-SPA-Platform` fits together.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Packages: 9](https://img.shields.io/badge/Packages-9%20%40build--once--spa%2F*-0ea5e9.svg)](#the-4-concentric-system-planes)
[![Live Demos: 4](https://img.shields.io/badge/Live%20Demos-4%20Subpaths-22c55e.svg)](https://build-once-spa-platform.web.app/)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**4 System Planes →**](#the-4-concentric-system-planes) &nbsp;·&nbsp; [**Stratified Layering & Stage-2 →**](#stratified-layering--stage-2-self-hosting) &nbsp;·&nbsp; [**Live Deployment Topology →**](#live-deployment-and-demo-topology) &nbsp;·&nbsp; [**Design Trade-Offs →**](#key-design-trade-offs-and-non-goals) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **The 30-Second Intuition:** Most frontend repos tangle *how code boots*, *where it is hosted*, *how quality is checked*, and *how AI agents touch it* into brittle YAML scripts. `Build-Once-SPA-Platform` separates those four concerns into **4 concentric planes** backed by thin provider-agnostic interfaces (**ports**), so you can swap bundlers, clouds, Git hosts, or AI CLIs without rewriting business logic.

---

## The 4 Concentric System Planes

```mermaid
flowchart TD
    P4["Plane 4: Multi-Tool Agentic Control Plane (@build-once-spa/agentic + governance MCP)"]
    P3["Plane 3: Deterministic Governance & Delivery FSM (@build-once-spa/governance)"]
    P2["Plane 2: Multi-Cloud Hosting, Preview & Publishing (deploy-cli, cdk-spa-preview, npm-publisher)"]
    P1["Plane 1: Client Runtime & Bundler Boot (runtime-base-path, vite, react, vue)"]

    P4 --> P3
    P3 --> P2
    P2 --> P1
```

### Plane 1 — Client Runtime & Bundler Boot (`4` Packages)

**Problem solved:** Rebuilding a frontend for every environment breaks release parity and fails on subpath mounts (`/previews/pr-42/`, `/defense/`) or packaged Smart TV `file://` containers.

- **`@build-once-spa/runtime-base-path`:** Discovers the mount prefix dynamically at boot (`override` > `window.__BUILD_ONCE_BASE_PATH__` > `<meta>` > URL pattern > `'/'`), blocks open redirects, handles `file://` + `#/` hash routing, and ships an ES2017 `./legacy` build.
- **`@build-once-spa/vite`:** Hooks Vite's `experimental.renderBuiltUrl` and injects a synchronous `<head>` bootstrap so dynamic imports resolve against the runtime base path.
- **`@build-once-spa/react` & `@build-once-spa/vue`:** Optional thin framework bindings (`<StaticImg>`, `basename`, `$assetUrl`)—skip both for zero-framework Web Components.

### Plane 2 — Multi-Cloud Hosting, Preview & Publishing (`3` Packages)

**Problem solved:** Shared staging environments collide, naive CDN configs cause mid-deploy missing-chunk white screens, and hardcoded registries lock in monorepos.

- **`@build-once-spa/deploy-cli`:** Stamps SHA-pinned `version.json` provenance, renders platform-specific static configs (`stamp-static`), verifies live origins via HTTP + headless Chromium (`verify --browser`), and runs fail-closed rollbacks (`rollback --auto-last-verified --verify-url <origin> --open-revert-pr`). See [**Cloud Hosting Provider Adapters**](../reference/cloud-hosting-provider-adapters.md).
- **`@build-once-spa/cdk-spa-preview`:** AWS CDK v2 construct (`BuildOnceSpaConstruct`) for private S3 OAC + CloudFront JS 2.0 split caching (`RFC 8246`: 1-year `immutable` hashed assets vs short-cached `index.html`), token-gated `/previews/pr-N/` (`403`/`302`), 14-day S3 expiry, and canary splits, plus `CodeArtifactRegistryConstruct`.
- **`@build-once-spa/npm-publisher`:** Topologically sorts workspace graphs, validates `dist/` artifacts, skips already-published versions idempotently, and injects any registry (`npmjs.org`, GitHub Packages, Verdaccio, CodeArtifact) without storing secrets in Git.

### Plane 3 — Deterministic Governance & Delivery Lifecycle (`1` Package)

**Problem solved:** Manual code reviews miss subtle drift, LLM-only CI judges flake, and "PR merged" gets confused with "working in production".

- **`@build-once-spa/governance`:** Reads one typed `build-once-spa.config.ts` ([**Config Contract**](../reference/governance-config-contract.md)) and executes fast, deterministic gates: AST & `v2.49` structural `lint` (`RFC-001`), pinned `rfc-score` (`bbcawodu/engineering-rfcs@v2.49`, `98` rules: `43` static mechanical + `55` semantic across `7` RFCs, polyglot `[0, 1]` strictness + SARIF 2.1.0), `coverage-gate` (`80/75/80` + `coverageScopeAudit`), `render-checklist`, and `check-changeset`.
- **Vendor-Neutral Ports:** `ChangesetProviderAdapter` ([GitHub/GitLab/local-git](../reference/changeset-provider-port.md)) and 5-op `TaskTrackerAdapter` ([GitHub Projects v2/Jira](../reference/task-tracker-provider-port.md)) decouple CI gates from any single vendor.
- **5-State Delivery FSM:** Tickets stay `delivery:merged-pending-prod` after merge and only auto-close as `delivery:live-verified` once live post-deploy verification passes ([**Tiered Verification FSM**](./tiered-verification-delivery-fsm.md)).

### Plane 4 — Multi-Tool Agentic Control Plane (`1` Package + Governance MCP)

**Problem solved:** Switching AI coding CLIs causes rule truncation, runaway subscription burn, and privacy leaks on private repos.

- **`@build-once-spa/agentic`:** Compiles `.ai/` into byte-synced vendor adapters (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/core.mdc`, `.github/copilot-instructions.md`) under a `16,384 B` L0 cap, computes `RFC-007` focused context profiles (`6/6` under budget), routes across `11` targets (`C0–C3` cost × `F0–F3` freedom), enforces `RFC-004 Section 3.2` privacy egress blocks (`403`), emits Turn-1 `CONTEXT_ECHO` handoffs, and records JSONL observability with quota advisories.
- **Lean Governance MCP (`build-once-gov mcp`):** Exposes a zero-dependency stdio JSON-RPC 2.0 server strictly under `600` schema tokens (`rfc_score`, `check_changeset`, and kill-switch-gated `ticket_delivery`) so `OpenCode`, `Gemini CLI`, `Claude Code`, and `Cursor` share identical deterministic enforcement.

---

## Stratified Layering & Stage-2 Self-Hosting

To prevent circular dependencies and self-contradicting lint rules, the platform separates shared contracts, governance checks, and consumer apps into three strict layers:

```
L0: @build-once-spa/contracts   (zero-dependency pure TS types, frozen enum-objects, runtime guards)
       ▲
L1: @build-once-spa/governance  (AST linter, policy engine, PR/scaffold generators & validators)
       ▲
L2: Consumers & Apps            (deploy-cli, runtime-base-path, examples/*, downstream SPAs)
```

- **L0 (`@build-once-spa/contracts`):** Holds zero-dependency structural types, frozen `Object.freeze({...} as const)` enum-objects, and `is<Domain>` runtime guards. L0 never imports L1 or L2.
- **L1 (`@build-once-spa/governance`):** Imports L0 contracts (such as `INVARIANT_RATCHET_MODE` and `EVENT_BUS_METHOD`) to enforce RFC-001 rules across all packages—including on `packages/governance/src` itself.
- **L2 (Consumers):** Application and tooling packages that consume L0 contracts and are validated by L1.

### Stage-2 Self-Hosting (`npm run lint:stage2`)

Like a self-hosting compiler, a governance linter must pass its own rules after every change (`Check_new(Source_new) = PASS`). Running `npm run lint:stage2` first compiles `@build-once-spa/contracts`, `@build-once-spa/math`, and `@build-once-spa/governance`, then executes the **newly built** `build-once-gov lint` against `packages/governance/src`.

### Real Ouroboros Example (The Checker Checking Itself)

When an AST rule flags bare string-literal dispatch arrays (such as `['emit', 'on', 'once', 'off']` in an event-channel dispatch check) or loose string comparisons (`looseStringDispatchCheck.ts`), the checker's own source code would fail if it hardcoded those raw strings. Moving the canonical definition into L0 (`packages/contracts/src/events/enums.ts`) solves the Ouroboros loop cleanly:

```ts
// L0: packages/contracts/src/events/enums.ts
export const EVENT_BUS_METHOD = /*#__PURE__*/ Object.freeze({
  EMIT: 'emit',
  ON: 'on',
  OFF: 'off',
  ONCE: 'once',
} as const);

export const isEventBusMethod = (value: unknown): value is EventBusMethod =>
  typeof value === 'string' &&
  (value === EVENT_BUS_METHOD.EMIT ||
    value === EVENT_BUS_METHOD.ON ||
    value === EVENT_BUS_METHOD.OFF ||
    value === EVENT_BUS_METHOD.ONCE);
```

Both L1 governance checks and L2 event buses import `EVENT_BUS_METHOD` from `@build-once-spa/contracts/events`, so `Check_new(Source_new)` passes with zero violations.

---

## Live Deployment and Demo Topology

All four regulated/streaming vertical demos compile **once** via `@build-once-spa/vite` and deploy to **GCP Firebase Hosting Spark (`$0/mo`, keyless OIDC WIF)** as the canonical live origin, with GitHub Pages as a secondary mirror:

| Live Endpoint | Example Workspace | Primary Architectural Proof |
| :--- | :--- | :--- |
| **`/`** ([Live Clinical Portal ↗](https://build-once-spa-platform.web.app/)) | `examples/clinical-portal` | Healthcare/HIPAA subpath `fetch()` SHA-256 + 7-probe ABAC isolation |
| **`/defense/`** | `examples/mission-console` | Air-gapped 4-enclave boundary audit + offline 24fps FMV HUD |
| **`/finance/`** | `examples/pnl-explorer` | 50,000-row virtualized PnL grid + TypedArray SoA calibration charts |
| **`/bio/`** | `examples/bio-imaging` | Zero-Three.js WebGL GLSL Shepp-Logan viewer + `4.00x` 2-bit DNA codec |

---

## Key Design Trade-Offs and Non-Goals

- **Why capability ports instead of one giant cloud wrapper?** Cloud IAM and hosting primitives differ sharply; thin adapters (`HostingProviderAdapter`, `ChangesetProviderAdapter`, `TaskTrackerAdapter`) keep each provider idiomatic without leaky lowest-common-denominator abstractions.
- **Why zero LLM judges as hard CI blockers?** Deterministic AST/manifest rules run in `< 5s` with `0%` flake (`RFC-004 FM-1/FM-2`); optional AI review stays strictly non-blocking advisory.
- **Non-Goal:** This repository is not an LLM inference runtime or monolithic framework—adopt any single package (`runtime-base-path`, `governance`, `agentic`, `deploy-cli`, `npm-publisher`) independently.

---

## CS, Algorithmic & Systems-Design Foundations

Each plane in `Build-Once-SPA-Platform` operationalizes a concrete CS and systems-design invariant:

- **DAG Cycle Detection & Topological Sort (`packages/governance/src/metrics/topoTarjan.ts`, `topoAnalyzer.ts`, `@build-once-spa/npm-publisher`):** Runs Tarjan's strongly connected components (`O(V + E)`) to reject cyclic workspace dependencies before release, and Kahn's topological ordering in `npm-publisher` so upstream packages always publish before dependents.
- **Parallel Critical-Path Execution (`run-workspace-waves`):** Partitions the workspace dependency DAG into zero-dependency execution waves bounded by the critical-path span (`T_∞`), saturating CPU cores across sibling packages while preserving deterministic build order.
- **Monotonic Quality Ratchet (`packages/governance/src/metrics/ratchet.ts`):** Enforces a monotonic non-regression invariant (`score_t >= score_{t-1}` / `violations_t <= violations_{t-1}`) against `.governance-baseline.json` so technical debt cannot silently creep upward across PRs.
- **PipelineSpec DAG IR (`#603`):** Planned typed intermediate representation compiling multi-stage verification and release steps into a single directed acyclic graph shared by CI, local preflight, and MCP runners.

---

## Where to Go Next

- **Status:** You now have the complete 4-plane domain map linking all 9 packages and 4 live deployments.
- **Next Logical Steps:** [**🧭 Codebase Tour (Read 8 Files in Order) →**](../../CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🤖 AI Operator Playbook →**](../how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**📐 ADR-0001 Topology →**](../adr/0001-agentic-package-and-repo-topology.md)
