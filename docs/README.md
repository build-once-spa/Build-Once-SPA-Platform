<div align="center">

# Build-Once SPA Platform — Documentation Hub (Diataxis)

**Find the exact guide you need in under 10 seconds, or follow a structured 60-minute self-study track to master all 9 packages, 4 live demos, and multi-tool AI governance.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../LICENSE)
[![Diataxis](https://img.shields.io/badge/Docs-Diataxis%204--Quadrant-0ea5e9.svg)](#the-4-diataxis-quadrants)
[![RFC Pin](https://img.shields.io/badge/RFCs-v2.49%20(98%20Rules%20%7C%2043%20Static)-22c55e.svg)](https://github.com/bbcawodu/engineering-rfcs)

**Jump to:** &nbsp; [**← Root README**](../README.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](../CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🤖 AI Playbook →**](./how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🧪 First Lab →**](./tutorials/01-first-subpath-and-ai-governed-change.md) &nbsp;·&nbsp; [**🏛️ Domain Model →**](./explanation/architecture-and-domain-model.md) &nbsp;·&nbsp; [**⚡ Agent Setup →**](./agent-setup.md)

</div>

> [!TIP]
> **Plain-Language Key Term — Diataxis:** A documentation framework that separates four distinct reader needs so guides never turn into walls of mixed prose: **Tutorials** (learning by doing), **How-To Guides** (solving a specific job), **Reference** (exact schemas, flags, and ports), and **Explanation** (why the architecture works the way it does).

---

## Guided Reading Tracks

Choose one track depending on whether you want **deep mental ownership of the entire codebase** or **the fastest path to your first governed PR**.

### Track A — Deep Codebase & Domain Mastery (60-Min Self-Study Path)

Follow this exact sequence to close any understanding gap across runtime boot, cloud hosting, deterministic governance, and AI tooling:

1. [**Codebase Tour (`CODEBASE_TOUR.md`) →**](../CODEBASE_TOUR.md) — Read the 8 load-bearing source files in dependency order across all 9 packages.
2. [**Architecture & Domain Model →**](./explanation/architecture-and-domain-model.md) — See how the 4 concentric system planes and 4 live Firebase/multi-cloud demos connect.
3. [**Tiered Verification Delivery FSM →**](./explanation/tiered-verification-delivery-fsm.md) — Understand how `QA > dev > agentic` eliminates "Hallucinated Done".
4. [**AI Context Portability →**](./explanation/ai-context-portability.md) — Learn how `.ai/` compiles byte-synced adapters under the 16,384-byte budget.
5. [**Governance Config Contract →**](./reference/governance-config-contract.md) — Inspect the single `build-once-spa.config.ts` contract controlling every gate.
6. [**Hands-On Lab: Subpath Boot & AI-Governed Change →**](./tutorials/01-first-subpath-and-ai-governed-change.md) — Run the local edge server, `version.json` stamp, and `--compact` gates yourself.

### Track B — Rapid Developer & Multi-Tool AI Onboarding (20-Min Path to First PR)

1. [**Agent Setup & 1-Block MCP Wiring →**](./agent-setup.md) — Wire the `<= 600`-token `build-once-gov` MCP server in one step.
2. [**AI-Assisted Development Operator Playbook →**](./how-to/ai-assisted-development.md) — Run `Antigravity`, `OpenCode`, `Gemini CLI`, `Ollama`, or `Claude Code` safely without eroding codebase understanding.
3. [**Hands-On Lab: Subpath Boot & AI-Governed Change →**](./tutorials/01-first-subpath-and-ai-governed-change.md) — Practice local verification before pushing a branch.
4. [**Contributing Guide →**](../CONTRIBUTING.md) — Review branch protection, changesets, and Zone 1 human merge gates.

---

## The 4 Diataxis Quadrants

### 1. [Tutorials →](./tutorials/README.md) *(Learning-Oriented — Hands-On Labs)*

| Guide | What You Build & Verify | Time |
| :--- | :--- | :--- |
| [**01 — First Subpath Boot & AI-Governed Change**](./tutorials/01-first-subpath-and-ai-governed-change.md) | Boot local edge simulator (`/` vs `/previews/pr-142/` vs `403` gate), stamp `version.json`, and run a multi-tool AI route + `--compact` governance check | 15 min |
| [**02 — Edge Routing, Preview Gating & Canary Walkthrough**](./tutorials/02-edge-routing-and-canary-walkthrough.md) | Screenshot-backed HTTP/browser proofs for Demos 1–3 (`/` vs `/previews/pr-142/items/99`, `403`/`302` cookie bootstrap, cache-safe canary) | 10 min |
| [**03 — Deploy CLI, Smart TV, Adapters & Publishing Walkthrough**](./tutorials/03-cli-smart-tv-and-publishing-walkthrough.md) | Verified CLI JSON outputs, `file://` Smart TV fallbacks, Vite/React/Vue adapters, topological `npm-publisher`, FAQ & live runbook | 10 min |
| [**Visual Demo Walkthrough (`DEMO.md`)**](../DEMO.md) | High-level presenter guide, live interactive consoles & full coverage matrix | 5 min |

### 2. [How-To Guides →](./how-to/README.md) *(Task-Oriented — Step-by-Step Recipes)*

| Guide | Task Solved |
| :--- | :--- |
| [**AI-Assisted Development & Multi-Tool Operator Playbook**](./how-to/ai-assisted-development.md) | Daily recipes for `Antigravity`, `OpenCode`, `Gemini CLI`, local `Ollama`, and `Claude Code`, local process lifecycle, privacy guards, and 5 anti-atrophy comprehension habits |
| [**Agent Setup & 1-Block MCP Guide (`agent-setup.md`)**](./agent-setup.md) | Truncation-proof 1-read MCP and CLI bootstrap for every coding agent (`RFC-007 Section 3.4`) |
| [**GCP Firebase Hosting Spark Bootstrap Runbook**](./how-to/gcp-firebase-spark-bootstrap-runbook.md) | Verified `$0/mo` Spark + keyless GitHub OIDC Workload Identity Federation setup |

### 3. [Reference →](./reference/README.md) *(Information-Oriented — Schemas, Ports & Contracts)*

| Guide | Contract Documented |
| :--- | :--- |
| [**Governance Config Contract**](./reference/governance-config-contract.md) | Full `GovernanceConfig` schema, `v2.49` `lint.structure` / `coverageScopeAudit` options, precedence, presets, and `spec/product-spec.json` |
| [**Mechanical vs. Non-Mechanical Checks**](./reference/governance-mechanical-checks.md) | Complete `lint.structure` table (`v2.49`: `43` static / `98` total) and AST vs. runtime boundary |
| [**Portable AI Context (`aiContext`) Contract**](./reference/agentic-context-contract.md) | `aiContext`, `workLog`, `repoScaffolds`, rule registries, and context engine exports |
| [**Polyglot `[0, 1]` Typing & BYO RFCs**](./reference/governance-polyglot-and-byo-rfcs.md) | Multi-language strictness (`TS/JS`, `Python`, `C#`, `C++`), SARIF 2.1.0 ingestion, and `rfc-manifest.json` schema |
| [**Changeset Provider Port**](./reference/changeset-provider-port.md) | Vendor-neutral `ChangesetProviderAdapter` across GitHub PRs, GitLab MRs, and local `git diff` |
| [**Task Tracker Provider Port**](./reference/task-tracker-provider-port.md) | 5-operation `TaskTrackerAdapter` contract across GitHub Issues/Projects v2 and Jira Cloud |
| [**Cloud Hosting Provider Adapters**](./reference/cloud-hosting-provider-adapters.md) | `HostingProviderAdapter` capability matrix across GCP Firebase Spark, AWS S3/CloudFront, Cloudflare, and GitHub Pages |
| [**Platform ROI & Problem Cost Matrix**](./reference/platform-roi-and-problem-matrix.md) | Full Problem 1–6 Before vs. After savings analysis, 6-role breakdown, and monthly AWS line-item floor |
| [**Machine Index (`llms.txt`)**](../llms.txt) | Compact 1-line index of every guide and package for AI agent discovery |

### 4. [Explanation & ADRs →](./explanation/README.md) *(Understanding-Oriented — Mental Models & Trade-Offs)*

| Guide | Concept Explained |
| :--- | :--- |
| [**Architecture & Domain Model (9 Packages, 4 Planes)**](./explanation/architecture-and-domain-model.md) | End-to-end mental model of runtime boot, hosting/promotion, deterministic governance, and the agentic control plane |
| [**AI Context Portability**](./explanation/ai-context-portability.md) | Why `.ai/` single-source compilation, 16 KB L0 ceilings, and focused profiles prevent silent rule truncation |
| [**Tiered Verification Delivery FSM**](./explanation/tiered-verification-delivery-fsm.md) | Why `QA > dev > agentic` with SHA-bound ledgers prevents unverified "done" tickets |
| [**ADR-0001: Agentic Package & Repo Topology**](./adr/0001-agentic-package-and-repo-topology.md) | Why `@build-once-spa/agentic` lives in the platform monorepo while personal rules stay in private `ai-context` |

---

## Where to Go Next

- **Status:** You have the full Diataxis documentation map and both reading tracks.
- **Next Logical Steps:** [**🧭 Codebase Tour →**](../CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🤖 AI Operator Playbook →**](./how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🏛️ Architecture & Domain Model →**](./explanation/architecture-and-domain-model.md)
