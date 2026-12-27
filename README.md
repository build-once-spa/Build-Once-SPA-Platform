<div align="center">

# Build-Once SPA Platform

**Build-once, deploy-anywhere SPA platform for constrained-app parity—Smart TVs, Healthcare/HIPAA portals, kiosks, and multi-cloud hosting (GCP Firebase Spark $0/mo, AWS, Cloudflare, GitHub Pages)**

[![Build-Once Delivery](https://github.com/build-once-spa/Build-Once-SPA-Platform/actions/workflows/build-once-delivery.yml/badge.svg)](https://github.com/build-once-spa/Build-Once-SPA-Platform/actions/workflows/build-once-delivery.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Packages: 9](https://img.shields.io/badge/Packages-9%20%40build--once--spa%2F*-0ea5e9.svg)](#2-packages--drop-in-guide)
[![Tests: 242 Passing](https://img.shields.io/badge/Tests-242%20Unit%2FInt%20%2B%206%20CDK-22c55e.svg)](#4-quick-start--local-verification)
[![Coverage Gate](https://img.shields.io/badge/Coverage-94.0%25%20L%20%7C%2083.0%25%20B%20%7C%2088.2%25%20F-10b981.svg)](#4-quick-start--local-verification)

**Jump to:** &nbsp; [**🌐 Live Demos ↗**](https://build-once-spa-platform.web.app/) &nbsp;·&nbsp; [**📚 Docs Hub →**](./docs/README.md) &nbsp;·&nbsp; [**🤖 AI Playbook →**](./docs/how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Visual Demo →**](./DEMO.md) &nbsp;·&nbsp; [**📦 Packages →**](#2-packages--drop-in-guide) &nbsp;·&nbsp; [**🏗️ Architecture →**](#3-architecture-overview) &nbsp;·&nbsp; [**🤝 Contributing →**](./CONTRIBUTING.md)

</div>

> [!TIP]
> **General constrained-app parity — adopt only what you need.** Compile a single immutable SPA artifact once and promote it identically across restricted runtimes, subpath mounts, and zero-SaaS AWS accounts—from **Smart TV / embedded apps** (Tizen `.wgt`, webOS `.ipk`, legacy Chromium) to **Healthcare / HIPAA clinical portals** (private AWS residency, reverse-proxy EHR subpaths, SHA-pinned audit trails). See **[`DEMO.md`](./DEMO.md)** for verified screenshots, HTTP captures, and CLI outputs.
>
> **Plain-Language Key Terms:** **Build-Once Artifact Promotion** = build your frontend once per Git commit and ship that exact tested zip to PR previews, staging, and production instead of rebuilding per environment · **Runtime Base-Path** = figuring out whether the app lives at `/` or `/previews/pr-42/` at page load instead of hardcoding it at compile time · **Continuous `[0, 1]` Typing Topology** = a dimmer switch (instead of an all-or-nothing light switch) letting legacy folders stay permissive while new/changed code ratchets up toward strict typing across TypeScript, JavaScript, Python, C#/ASP.NET, and C++ · **SARIF 2.1.0** = a universal static-analysis report format spoken by `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, and ESLint · **CloudFront OAC** = AWS CDN access control keeping S3 100% private while serving public/gated HTTPS traffic.
>
> **Authoring vs. Governance Positioning:** Every `@build-once-spa/*` package is **authored in maximum-strict TypeScript** (consumable by both plain JavaScript and strict TypeScript applications); `@build-once-spa/governance` **configurably governs repositories across a continuous `[0, 1]` typing topology** from dynamic/legacy to maximum-strict across **Web (TS/JS), Python, C#/ASP.NET, and C++**.

<details>
<summary><b>Table of Contents</b></summary>

- [1. Real-World Problem Cases, Solutions & Monthly Cost Breakdown](#1-real-world-problem-cases-solutions--monthly-cost-breakdown)
- [2. Packages & Drop-In Guide](#2-packages--drop-in-guide)
- [3. Architecture Overview](#3-architecture-overview)
- [4. Quick Start & Local Verification](#4-quick-start--local-verification)
- [5. Repository Layout](#5-repository-layout)
- [License](#license)

</details>

<details>
<summary><b>Live 4-Demo Subpath Showcase (`/`, `/defense/`, `/finance/`, `/bio/`) &amp; 6-Role Cost-Benefit Matrix</b></summary>

All four production demos are compiled **once** with `@build-once-spa/vite` + `@build-once-spa/runtime-base-path`, mounted cleanly under subpath prefixes via `deploy-cli stamp-static`, share the same **Dismissible Interactive Guided Walkthrough (`RFC-005 Section 2.5`)**, **4-Control Layout Dogfooding Drawer (`Shift+D`)**, and **6-Role Stakeholder Switcher**, and are verified post-deploy by headless Chromium:

| Live Subpath Demo | Vertical & Primary Proof | Core Technical Capabilities | Post-Deploy Verification |
| :--- | :--- | :--- | :--- |
| [**`/` (Clinical Portal) ↗**](https://build-once-spa-platform.web.app/) | Healthcare / HIPAA & GovCloud Enclave | Live subpath `fetch()` SHA-256 proof, Sky-High Admin → Isolated IAM `dynamodb:LeadingKeys` 7-probe ABAC console, Private AWS vs. PaaS cost calculator | `deploy-cli verify --browser` + `[SPEC-BIZ-001]` |
| [**`/defense/` (Defense FMV Console) ↗**](https://build-once-spa-platform.web.app/defense/) | Air-Gapped GovCloud IL4/5 & SCIF | 4-Enclave boundary audit (`NIPR`, `GovCloud 403`, `SCIF 0-Egress`, `file://`), zero-iframe offline 24fps Daylight/FLIR FMV telemetry & anomaly export | `deploy-cli verify --browser` + `[SPEC-BIZ-002]` |
| [**`/finance/` (Financial PnL & Forecast Explorer) ↗**](https://build-once-spa-platform.web.app/finance/) | Quant FinTech & AI Forecasting | 50,000-row virtualized multi-region PnL pivot grid (~26 DOM nodes mounted at 60fps), synchronized Intraday PnL & 10-decile Forecast Calibration charts (Brier/Log-Loss/ECE), live measured Naive vs. Columnar TypedArray (`kdb+`/`pandas` SoA) browser benchmark | `deploy-cli verify --browser` + `[SPEC-BIZ-003]` |
| [**`/bio/` (WebGL Bio-Imaging & DNA Lab) ↗**](https://build-once-spa-platform.web.app/bio/) | Computational Biology & Medical Imaging | Zero-Three.js (`<= 35 kB` gz) WebGL GLSL 16-bit Shepp-Logan phantom slice viewer (`WW/WL`, `Grayscale/Viridis/Thermal/Sobel Edge`, `Z`), interactive 3D B-DNA double helix, 64-codon Silent/Missense/Nonsense point-mutation lab, and live `100K`-base `4.00×` lossless 2-bit DNA codec speed race (`100 KB → 25 KB` + IEEE CRC-32) | `deploy-cli verify --browser` + `[SPEC-BIZ-004]` |

**6-Role Cost-Benefit & Value Breakdown *(12-engineer baseline, `$100/hr` blended rate, 5 environments)*:**

- **Product Designer:** `< 30s` cold walk-in proof with dismissible Set-Theory-Game-style Interactive Guided Walkthroughs (`RFC-005 Section 2.5`), deterministic container-aware Display Matrix (`320px..1920px` + `tv-10ft`), `0` box-containment leaks, `0` emojis, and progressively disclosed `Shift+D` layout dogfooding.
- **Staff Engineer:** `1` immutable SHA-256 build promoted everywhere (–80% CI rebuilds), columnar TypedArray SoA (`~1.25 MB` vs. `~7.2 MB` JS objects), exact `4.00×` lossless 2-bit DNA bit-packing + custom GLSL shaders (`<= 35 kB` gz), strict TypeScript (`0 any`), and `100/100` `engineering-rfcs@v2.41` (`78` rules across `7` RFCs).
- **EM / PM:** `~55–65 team-hrs/mo` reclaimed via parallel token-gated `/previews/pr-N/` URLs, `< 2 min` canary rollbacks, plain-English compliance scorecards, and closed-loop post-deploy live verification eliminating "Hallucinated Done" tickets.
- **CTO:** `$0.05–$1.50/mo` private AWS S3 OAC + CloudFront JS 2.0 floor (`$0.00/mo` on GitHub Pages) vs. `$30K–$54K/yr` Enterprise PaaS + HIPAA BAA, polyglot `[0, 1]` governance across TS/JS/Python/C#/C++ + SARIF 2.1.0, retaining `~$105K–$190K` direct 3-year cash and `~5,150+` engineering hours.
- **Founder / CEO:** Unblocks regulated Healthcare, Defense, Fintech, and Biotech buyer security questionnaires on Day 1 with 100% single-tenant AWS residency, `$0/seat` vendor escalation, `$0` commercial UI grid/3D library license burn, and shareable token-gated customer pilot URLs.
- **Academic / CS Researcher:** Executable formal invariants—decidable ABAC predicates, Shannon-optimal `log2(4) = 2`-bit DNA encoding (`4.00×` exact), strictly proper scoring rules (Brier/Log-Loss/ECE), `O(1)` viewport DOM virtualization, and monotone `[0, 1]` rule filtrations (`tau <= effectiveLevel`) with 100% open-source reproducibility.

</details>

<details>
<summary><b>Constrained-App Parity Matrix: Smart TV vs. Healthcare Applications</b></summary>

| Constraint Dimension | Smart TV & Embedded Clients | Healthcare & Regulated Clinical Apps | Platform Primitive Solving Both |
| :--- | :--- | :--- | :--- |
| **Runtime & Container** | Packaged `file://` containers (Tizen `.wgt` / webOS `.ipk`), legacy Chromium 53–70 lacking `globalThis`, low-RAM SoCs | Locked-down hospital workstations, clinical kiosks, embedded EHR WebViews, reverse-proxy hospital subpaths (`/ehr/portal/`) | `@build-once-spa/runtime-base-path` (`./legacy` ES2017, `file://` + `#/` fallback) + `@build-once-spa/vite` / `react` / `vue` |
| **Data Residency & Hosting** | Studio DRM/EME, WAF, custom TLS; PaaS blocked | HIPAA/PHI BAA & strict preview gating | Multi-cloud ([GCP Firebase Spark `$0/mo` + OIDC WIF](./docs/how-to/gcp-firebase-spark-bootstrap-runbook.md), AWS S3 OAC + CloudFront, Cloudflare Pages, GitHub Pages — [matrix](./docs/reference/cloud-hosting-provider-adapters.md)) & `ChangesetPort` (GitHub/GitLab) / `TaskTrackerPort` (Projects/Jira) |
| **Release Parity & Auditability** | Identical bits from PR preview → QA TV → OEM-pinned `/releases/<tag>/` without rebuilding | Validated build-once promotion across dev → clinical UAT → prod with SHA-pinned `version.json` audit trails & instant rollback | `@build-once-spa/cdk-spa-preview` + `@build-once-spa/deploy-cli` (`stamp`, `verify --browser`, deterministic canary split) |
| **Supply-Chain & Registry Control** | Private internal SDKs & component packages across Verdaccio / GitHub Packages / AWS CodeArtifact | Air-gapped or VPC-bound enterprise artifact registries (AWS CodeArtifact / Artifactory) with strict manifest & dependency hygiene | `@build-once-spa/npm-publisher` + `CodeArtifactRegistryConstruct` |

</details>

---

## 1. Real-World Problem Cases, Solutions & Monthly Cost Breakdown

Every package in this monorepo exists to eliminate a concrete, expensive operational failure mode seen in production Smart TV, streaming, and regulated healthcare/enterprise SPA deployments.

### Problem 1 — Rebuilding Per Environment Breaks Release Parity, Subpath Deep Links & Legacy Boot
- **Real-World Case (Smart TV & Regulated Healthcare):**
  - *Smart TV Release Regression:* A streaming team validates `build-qa` on Samsung Tizen (`file://` `.wgt`) and LG webOS (`file://` `.ipk`), then rebuilds with `PUBLIC_URL=https://tv.prod.example.com/` for production. A silent bundler difference or missing polyfill slips into the prod bundle, crashing Chromium 53–70 WebViews that lack `globalThis` and breaking nested deep links (`/previews/pr-142/items/99`).
  - *Healthcare / HIPAA Clinical Portal:* A hospital patient-intake SPA must mount under a reverse-proxied EHR subpath (`/ehr/intake/`) in UAT and `/` in production. Rebuilding per environment invalidates QA/compliance sign-off because production bits are no longer the exact SHA-verified bytes tested in UAT.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - Compiles **one immutable artifact per Git commit SHA** ([Twelve-Factor Factor V](https://12factor.net/build-release-run)), resolves the mount prefix dynamically at boot (`override` > `window.__BUILD_ONCE_BASE_PATH__` > `<meta>` > `mountPatterns` > `'/'`), sanitizes open redirects (`//evil.example`), falls back to `./` and `#/` on `file://` containers, and ships an ES2017 `./legacy` build.
- **Drop-In Packages *(works on AWS, Akamai, Nginx, Cloudflare, hospital reverse proxies, or packaged TVs)*:**
  - **Pick 1 bundler:** [`@build-once-spa/runtime-base-path`](./packages/runtime-base-path/README.md) *(Webpack / Plain JS / ES2017 `./legacy`)* **OR** [`@build-once-spa/vite`](./packages/vite-adapter/README.md) *(Vite 4+ `experimental.renderBuiltUrl` + `<head>` bootstrap)*.
  - **Optional UI adapter *(pick 0 or 1)*:** [`@build-once-spa/react`](./packages/react-adapter/README.md) *(React Router + `<StaticImg>`)* **OR** [`@build-once-spa/vue`](./packages/vue-adapter/README.md) *(Vue Router + `$assetUrl`)* **OR** *none for plain JS / Web Components*.

### Problem 2 — Shared Lower Environments Collide, Previews Leak & Third-Party SaaS Hosts Are Blocked
- **Real-World Case:**
  - *4-Team Staging Bottleneck:* Engineers overwrite one shared `dev` / `stg` S3 bucket every afternoon, blocking QA sign-off and hiding HTTPS-only bugs (DRM/EME licenses on Smart TVs; WebAuthn, OAuth callbacks, and strict CSP/CORS in healthcare portals).
  - *Compliance & BAA Block:* Vercel Pro/Enterprise (`$20–$200+/seat/mo` + enterprise SSO/BAA contracts) or Netlify cannot host studio-DRM pre-release apps or HIPAA/PHI portals that must keep 100% of storage, TLS, WAF, and access logs inside the company's own AWS account.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - Provisions **100% AWS-account-resident per-PR HTTPS previews** (`/previews/pr-142/`) on private versioned S3 (`BLOCK_ALL`) + CloudFront OAC + JS 2.0 CloudFront Functions (`302` bare-prefix normalization, `403 no-store` preview gate, remote-control-friendly `?preview_token` cookie bootstrap, `X-Robots-Tag: noindex`, and 14-day S3 lifecycle auto-expiry so preview storage never grows unbounded).
- **Drop-In Package:** [`@build-once-spa/cdk-spa-preview`](./packages/cdk-spa-preview/README.md) (`BuildOnceSpaConstruct`, `CodeArtifactRegistryConstruct`, or standalone `createViewerRequestFunctionCode()`).

### Problem 3 — Stale `index.html`, Deleted-Chunk Outages & Canary Cache Poisoning
- **Real-World Case:**
  - *Mid-Deploy Chunk 404 Storm:* A team uploads a new SPA build to S3 with uniform CDN TTLs. Cached `index.html` keeps requesting deleted `chunk-a1b2.js` files, white-screening active living-room TVs and clinical workstations. Worse, pushing a risky release to 100% of users simultaneously—or naively splitting canary traffic without varying CloudFront cache keys—serves broken canary HTML to stable users.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - Enforces [RFC 8246](https://www.rfc-editor.org/rfc/rfc8246) split caching (`max-age=31536000, immutable` for hashed assets vs. `60–300s, must-revalidate` for `index.html` and `version.json`), deterministic `0–100%` IP/cookie/`?release=canary` root splitting with isolated CloudFront `HtmlEntryCachePolicy` keys, and instant zero-rebuild rollbacks via immutable `/releases/<tag>/` prefixes.
- **Drop-In Packages:** [`@build-once-spa/cdk-spa-preview`](./packages/cdk-spa-preview/README.md) + [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md).

### Problem 4 — Opaque CI Pipelines, Unverified Deploys & Cross-Repo RFC Drift
- **Real-World Case:**
  - *"Green CI, Broken Preview" & Eroding Standards:* Bash scripts buried inside GitHub Actions YAML cannot be tested locally, miss stale SHA rollouts, and let coding standards (`any` leaks, wildcard IAM, missing error handling) quietly regress as teams rotate across repositories.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - Ships a zero-dependency, CI-agnostic CLI (`stamp`, `stamp-static`, `plan`, `deploy`, `verify --browser`, `lint`, `coverage-gate`, `check-quality`, `rfc-rules` lifecycle/migration tooling, and injectable `rfc-score` syncing pinned `rules/rfc-manifest.json` releases with `0–100` PR scorecards & SARIF inline annotations) plus a zero-install local CloudFront + S3 edge simulator (`npm run dev:edge`).
- **Drop-In Package:** [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md).

### Problem 5 — Hardcoded npm Registries, Out-of-Order Multi-Package Publishes & Supply-Chain Drift
- **Real-World Case:**
  - *Broken Monorepo Publishing:* Publishing 14+ shared component packages manually fails when a leaf package has not finished publishing before a dependent package, breaks CI retries when a version already exists, risks leaking `.npmrc` auth tokens into Git, and locks teams into a single registry instead of switching cleanly across `npmjs.org`, GitHub Packages, local Verdaccio, Artifactory, or VPC-isolated **AWS CodeArtifact**.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - Topologically sorts workspaces (with cycle detection), validates built `dist/` outputs, skips already-published versions idempotently, emits secret-free `${ENV_VAR}` `.npmrc` configs, and pairs optionally with least-privilege AWS CodeArtifact IaC (`CodeArtifactRegistryConstruct`).
- **Drop-In Package:** [`@build-once-spa/npm-publisher`](./packages/npm-publisher/README.md).

### Problem 6 — Coordinated Multi-Agent AI Engineering Drift, Stub Leakage & Merge Collisions
> [!NOTE]
> **Scope Boundary (No Hype):** `Build-Once-SPA-Platform` is **not** an LLM runtime or prompt framework (it does not replace LangGraph, CrewAI, or model tool loops). Instead, it provides the **deterministic verification harness, isolation boundaries, and cross-repo governance layer** required to run parallel coding agents (Claude Code, Codex, Gemini/Antigravity, Cursor) safely across production repositories.

- **Real-World Case:**
  - *Parallel Agent Chaos:* Teams fanning out 3–10 concurrent coding agents across a multi-repo stack quickly hit four deterministic bottlenecks: (1) agents ship `TODO: implement` stubs, `: any` escapes, or hallucinated "all green" claims; (2) monolithic 1,500-LOC files cause constant merge collisions; (3) high PR velocity leaves sprint boards and cross-repo epics out of sync; and (4) unit-only verification misses broken subpath previews, memory leaks, or bundle regressions.
- **How `Build-Once-SPA-Platform` Directly Solves It:**
  - **Deterministic Hard Gates Only (`RFC-004` + `@build-once-spa/governance@0.1.5`):** Evaluates every PR against pinned `engineering-rfcs@v2.41` (`78` rules across `7` RFCs; `FM-1`/`FM-2`: zero flaky LLM judges in CI), blocking placeholder stubs (`RFC-004 Section 3.6`), strict-TS escapes, circular DAG imports, and oversized modules (`> 250 LOC`) in `< 5s` — plus configurable polyglot `[0, 1]` typing topology & `--sarif-in` SARIF 2.1.0 ingestion across TS/JS, Python, C#/ASP.NET, and C++.
  - **Parallel-Safe Modularity & Topological Publishing:** Strict `<= 150 LOC` soft boundaries + workspace package isolation prevent cross-agent merge collisions while `@build-once-spa/npm-publisher` orders multi-package releases deterministically.
  - **Closed-Loop AI Agent Supervision & 5-State Delivery FSM (`ticket-delivery` + `verify --browser`):** Eliminates AI coding agents' **"Hallucinated Done"** failure mode. *Tickets never turn 'Done' on merge alone—they stay in `Merged · Pending Live` (`delivery:merged-pending-prod`) until a headless browser confirms the real public site is serving the new SHA with zero errors (`delivery:live-verified`), or automatically re-open as `Verification Failed` (`delivery:verification-failed`) with the exact failure log and CI run URL.* Multi-org GitHub App `ticket-sync` rolls up verified progress across parent epics automatically with zero manual Kanban dragging.
- **Conservative Measurable Delta (5–12 Engineer Team Running Parallel Coding Agents):** Reclaims **`~12–20 eng-hrs/mo`** (`$14.4K–$24K/yr` at `$100/hr`) in Senior/Staff PR rework, merge-conflict resolution, and manual sprint triage—while preventing unverified stubs and broken subpath rollouts from reaching production.
- **Drop-In Packages:** [`@build-once-spa/governance`](./packages/governance/README.md) + [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md) + [`RFC-004`](https://github.com/bbcawodu/engineering-rfcs/blob/main/rfcs/rfc-004/README.md).

### Problem-by-Problem Before vs. After Cost & Time Savings Analysis

*Transparent modeling baseline: a **12-engineer frontend / streaming / web platform team** shipping ~20 deployments/day across 5 environments (`dev`, `qa`, `staging`, `prod`, plus TV/packaged targets), ~50 PRs/month, ~100 GB/month CDN egress, and a conservative `$100/hr` blended fully-loaded engineering rate (`$200K/yr`). Adjust linearly for your team size.*

#### Problem 1 — Multi-Environment / Smart TV Rebuild Sprawl (`@build-once-spa/runtime-base-path` + `@build-once-spa/vite`)
- **Before (Rebuild per Env + Target):**
  - **CI Runner Compute:** 5 targets × 20 builds/day × 6 min/build ≈ `12,000 CI min/mo` → **`~$180–$450/mo`** (larger GitHub Actions / Buildkite runners).
  - **Engineering Wait & Drift Debugging:** ~35–42 eng-hrs/mo lost waiting on redundant builds and chasing *"worked in QA, broke in prod/Tizen"* base-path bugs → **`~$3,800/mo`**.
- **After (`Build-Once-SPA-Platform`):**
  - **Single Immutable Build:** 1 build promoted everywhere → **`~$40–$90/mo`** CI compute + **<4 eng-hrs/mo** promotion overhead (`~$400/mo`).
- **Net Savings Over Time:**
  - **Monthly:** `~$140–$360` infra + `~34 eng-hrs` (`~$3,400` engineering capacity)
  - **Year 1:** **`~$1,680–$4,320` infra + `~408 eng-hrs` (`~$40,800` value)**
  - **3-Year Cumulative:** **`~$5,040–$12,960` infra + `~1,224 eng-hrs` (`~$122,400` value)**

#### Problem 2 — Regulated AWS Hosting vs. Third-Party Enterprise PaaS (`@build-once-spa/cdk-spa-preview`)
- **Before (Vercel/Netlify Enterprise w/ SSO, BAA, WAF OR Naive DIY AWS with 2 NAT Gateways + Lambda@Edge):**
  - **Enterprise PaaS:** `$2,500–$4,500/mo` (`$30,000–$54,000/yr`) plus ~80–120 hrs/yr in vendor security reviews / BAA renewals.
  - **Naive DIY AWS (NAT Gateways + Lambda@Edge + Unexpired S3):** `$80–$130/mo` (`$960–$1,560/yr`) plus unbounded S3 growth.
- **After (`BuildOnceSpaConstruct` — Private S3 OAC + CloudFront JS 2.0 + 14-day Lifecycle, Zero NAT Gateways):**
  - **AWS Cost:** **`$0.05–$1.50/mo`** under AWS free tiers (1 TB/mo CloudFront + 2M/mo CF Functions free; `~$5–$15/mo` at multi-TB traffic) — or **`$0.00/mo`** on GitHub Pages via `stamp-static`.
- **Net Savings Over Time (vs. Enterprise PaaS):**
  - **Monthly:** **`~$2,495–$4,495/mo`** direct SaaS savings + 100% AWS account residency
  - **Year 1:** **`~$29,940–$53,940/yr`** direct cash + `~100 eng/sec-hrs` saved
  - **3-Year Cumulative:** **`~$89,820–$161,820`** direct cash saved

#### Problem 3 — Shared Staging Bottlenecks & Big-Bang Releases (`@build-once-spa/cdk-spa-preview` + Canary Split)
- **Before (Single Shared Staging + Big-Bang Prod Pushes):**
  - **Staging Queue Wait Time:** QA/PM/designers blocked waiting for staging deploys (~55–65 team-hrs/mo) + `$300–$450/mo` extra staging infrastructure → **`~$6,000/mo`** combined drag.
  - **Bad Prod Releases:** 2–4 bad releases/year × 60 min rollback & stale-cache incident triage → **`~40–60 eng-hrs/yr`** + customer churn risk.
- **After (Token-Gated `/previews/pr-N/` + Weighted CloudFront Canary `5% → 25% → 100%`):**
  - **Unlimited Parallel PR Previews:** **`~$0.10–$8/mo`** (auto-expired at 14 days), instant `?preview_token` TV/stakeholder links, and `<2 min` canary rollback.
- **Net Savings Over Time:**
  - **Monthly:** `~$300–$440` infra + `~55–65 team-hrs` (`~$5,500–$6,500` velocity reclaimed)
  - **Year 1:** **`~$3,600–$5,280` infra + `~720 team-hrs` (`~$72,000` value)**
  - **3-Year Cumulative:** **`~$10,800–$15,840` infra + `~2,160 team-hrs` (`~$216,000` value)**

#### Problem 4 — Fragile Bash CI Scripts & Architecture/RFC Drift (`@build-once-spa/deploy-cli` + `rfc-score`)
- **Before (Hand-Rolled CI YAML + Manual Staff PR Policing):**
  - **Manual Review & Drift Tax:** ~20–24 Senior/Staff hrs/mo catching circular dependencies, `any` leaks, stale `version.json` SHAs, and broken deep links manually → **`~$2,200/mo`**.
- **After (`deploy-cli verify --browser`, `lint`, `coverage-gate`, and `rfc-score --ref v2.41` Polyglot `[0, 1]` + SARIF 2.1.0 Gate):**
  - **Automated Deterministic Gates:** **`$0.00/mo`** (MIT open source), catches regressions before merge with `0–100` PR scorecards and SARIF inline annotations.
- **Net Savings Over Time:**
  - **Monthly:** `~20–24 Staff eng-hrs` (`~$2,200/mo` review leverage reclaimed)
  - **Year 1:** **`~264 eng-hrs` (`~$26,400` value)**
  - **3-Year Cumulative:** **`~792 eng-hrs` (`~$79,200` value)**

#### Problem 5 — Broken Multi-Package npm Publishing & Registry Lock-In (`@build-once-spa/npm-publisher`)
- **Before (Manual Leaf-First Releases & Hardcoded `.npmrc`):**
  - **Release Failures & Retries:** ~6–10 eng-hrs/mo fixing out-of-order publishes, version collisions, and private registry migration scripts → **`~$800/mo`**.
- **After (`build-once-spa-publish` Topological Publisher + Injectable Registry + `CodeArtifactRegistryConstruct`):**
  - **One-Command Idempotent Publishes:** **`$0.00/mo`** tool cost, `<1 eng-hr/mo` release overhead across `npmjs.org`, GitHub Packages, Verdaccio, Artifactory, or AWS CodeArtifact.
- **Net Savings Over Time:**
  - **Monthly:** `~7 eng-hrs` (`~$700/mo`)
  - **Year 1:** **`~84 eng-hrs` (`~$8,400` value)**
  - **3-Year Cumulative:** **`~252 eng-hrs` (`~$25,200` value)**

#### Problem 6 — Coordinated Multi-Agent AI Drift, Stub Leakage & Merge Collisions (`@build-once-spa/governance` + `RFC-004`)
- **Before (Unconstrained Parallel Coding Agents on Monolithic Files & Unsynced Trackers):**
  - **Rework, Stub Cleanup & Triage Tax:** ~12–20 Senior/Staff eng-hrs/mo (5–12 engineer team) reverting placeholder `TODO` stubs, resolving merge collisions on 1,000+ LOC files, and reconciling drifted cross-repo issues → **`~$1,200–$2,000/mo`**.
- **After (`build-once-gov rfc-score`, `check-pr`, `sync-parent-issue`, `lint`, `<= 150 LOC` Boundaries & Isolated `/previews/pr-N/`):**
  - **Deterministic Hard Gates Only (`FM-1`/`FM-2`):** **`$0.00/mo`** (MIT open source; zero flaky LLM judges in CI), blocking stubs/escapes/DAG cycles in `<5s` and auto-closing linked tickets on merge via a single multi-org GitHub App.
- **Net Savings Over Time:**
  - **Monthly:** `~12–20 eng-hrs` (`~$1,200–$2,000/mo` Senior/Staff rework reclaimed)
  - **Year 1:** **`~144–240 eng-hrs` (`~$14,400–$24,000` value)**
  - **3-Year Cumulative:** **`~432–720 eng-hrs` (`~$43,200–$72,000` value)**

#### Cumulative Summary Across All 6 Problems (12-Engineer Team)
- **Direct Hard Infrastructure / SaaS Cash Saved:**
  - **Year 1:** **`~$35,200 – $63,500/yr`** (vs. Enterprise PaaS + extra CI/staging)
  - **3-Year Total:** **`~$105,600 – $190,600`** hard cash retained
- **Engineering & QA Time Reclaimed:**
  - **Year 1:** **`~1,715 – 1,810+ hours/year`** (~0.9 FTE of Staff/Senior engineering capacity)
  - **3-Year Total:** **`~5,150 – 5,440+ hours`** (~2.6 FTE-years redirected from CI/deploy/agent-drift friction into product features)
- **AWS-Native Monthly Operating Cost Floor:** **`$0.05 – $1.50/month`** under AWS free tiers (or **`$0.00/month`** in GitHub Pages static mode).

<details>
<summary><b>Monthly AWS Line-Item Breakdown & Engineering Trade-Offs</b></summary>

- **CloudFront CDN (1 TB/mo always-free tier):** `$0.00/mo` (then `$0.085/GB` above 1 TB).
- **CloudFront Functions JS 2.0 (2M invocations/mo always-free tier):** `$0.00/mo` (then `$0.10` per 1M invocations — ~1/6th Lambda@Edge).
- **Private Versioned S3 + 14-Day Lifecycle Expiry (~2–5 GB active artifacts):** `~$0.05–$0.15/mo`.
- **Optional Route 53 Hosted Zone + ACM TLS Certificate:** `$0.50/mo` (ACM public TLS cert is `$0.00`).
- **NAT Gateways:** `$0.00/mo` (zero NAT Gateways provisioned).
- **Why AWS-Native instead of Vercel/Netlify:** Constrained applications—especially **Smart TV streaming platforms** (studio DRM/EME, enterprise CDN/WAF/geo-blocking contracts, legacy TV TLS cipher suites) and **Healthcare / HIPAA systems** (BAA data residency, private S3 encryption/access logs, VPC/IP-restricted clinical previews)—frequently cannot route builds or traffic through third-party edge SaaS clouds. Private S3 + CloudFront OAC keeps 100% of assets and audit logs inside your AWS account for pennies per month.
- **Why CloudFront Functions (JS 2.0) instead of Lambda@Edge:** URI rewrites, bare-prefix `302`s, token cookie bootstrap, and FNV-1a canary hashing require zero network I/O. CloudFront Functions run at sub-millisecond latency with zero cold starts at ~1/6th the cost of Lambda@Edge—and run identically locally via `tools/local-edge-server/server.mjs`.

</details>

---

## 2. Packages & Drop-In Guide

Each package owns one focused responsibility and includes its own standalone **`README.md`** (install, API/CLI, config) and **`DEMO.md`** (happy & sad-path walkthrough):

| Package | Problem Solved | When to Install *(Pick Only What You Need)* | Docs & Walkthrough |
| :--- | :--- | :--- | :--- |
| **`@build-once-spa/runtime-base-path`** | Problem 1 | **Webpack 5, Plain JS, Web Components, Smart TVs, clinical kiosks, or legacy browsers (`./legacy`)** *(pulled in automatically by `vite`, `react`, `vue`)* | [README](./packages/runtime-base-path/README.md) · [DEMO](./packages/runtime-base-path/DEMO.md) |
| **`@build-once-spa/vite`** | Problem 1 | **Vite 4+ apps only** *(replaces Webpack's `setWebpackPublicPath` entry split)* | [README](./packages/vite-adapter/README.md) · [DEMO](./packages/vite-adapter/DEMO.md) |
| **`@build-once-spa/react`** | Problem 1 | **React 18+ apps only** *(optional; skip for Vue or plain JS)* | [README](./packages/react-adapter/README.md) · [DEMO](./packages/react-adapter/DEMO.md) |
| **`@build-once-spa/vue`** | Problem 1 | **Vue 3 apps only** *(optional; skip for React or plain JS)* | [README](./packages/vue-adapter/README.md) · [DEMO](./packages/vue-adapter/DEMO.md) |
| **`@build-once-spa/cdk-spa-preview`** | Problems 2 & 3 | **AWS S3 + CloudFront hosting** *(drop into `infra/` in a single frontend repo OR a shared IaC repo; deploy via any CI runner)* | [README](./packages/cdk-spa-preview/README.md) · [DEMO](./packages/cdk-spa-preview/DEMO.md) |
| **`@build-once-spa/deploy-cli`** | Problems 3 & 4 | **CI/CD SPA stamping, deploy plans, live HTTP/Chromium verification & PR quality gates** *(any CI runner or `spa-preview-release.yml`)* | [README](./packages/deploy-cli/README.md) · [DEMO](./packages/deploy-cli/DEMO.md) |
| **`@build-once-spa/npm-publisher`** | Problem 5 | **Multi-package npm publishing & consumer `.npmrc` sync** *(completely independent of SPA hosting/bundlers; or `reusable-npm-publish.yml`)* | [README](./packages/npm-publisher/README.md) · [DEMO](./packages/npm-publisher/DEMO.md) |
| **`@build-once-spa/governance`** | Problems 4 & 6 | **Deterministic `RFC-001..007` scoring (`rfc-score`), strict AST lint, PR/changeset & ticket sync (`check-changeset`, `render-checklist`, `ticket-delivery`), and `<= 600`-token stdio MCP server** | [README](./packages/governance/README.md) · [DEMO](./packages/governance/DEMO.md) · [RFC-004 ↗](https://github.com/bbcawodu/engineering-rfcs/blob/main/rfcs/rfc-004/README.md) |
| **`@build-once-spa/agentic`** | Problem 6 | **Portable `.ai/` context compilation, `RFC-007` focused context profiles, 11-target `C0–C3`/`F0–F3` router, privacy-guarded `handoff --to <tool>` + Turn-1 `CONTEXT_ECHO`, and JSONL observability** | [README](./packages/agentic/README.md) · [AI Playbook](./docs/how-to/ai-assisted-development.md) · [ADR-0001](./docs/adr/0001-agentic-package-and-repo-topology.md) |

<details>
<summary><b>Drop-In Guide for Problem 6 — 3-Step Multi-Agent & Org Governance Setup (`@build-once-spa/governance`)</b></summary>

```bash
# 1. Install the deterministic governance CLI in any repository
npm install -D @build-once-spa/governance

# 2. Add a typed build-once-spa.config.ts (or "buildOnceSpa" key in package.json)
#    selecting a preset ("rfc-001" | "zero-framework" | "spa-app" | "backend-service" | "docs-only")
npx build-once-gov lint --root .
npx build-once-gov rfc-score --root . --ref v2.41 --base origin/main --format markdown
# Polyglot [0, 1] typing topology + external SARIF 2.1.0 ingestion (Python / C# / C++ / JS / TS)
npx build-once-gov rfc-score --root . --ref v2.41 --language python --runtime fastapi --typing-strictness 0.7 --sarif-in reports/mypy.sarif --format markdown

# 3. Wire PR merge & cross-repo ticket sync in GitHub Actions (zero flaky LLM gates)
npx build-once-gov check-pr --repo "$GITHUB_REPOSITORY" --pr "$PR_NUMBER"
npx build-once-gov sync-parent-issue --repo "$GITHUB_REPOSITORY" --issue "$ISSUE_NUMBER"
```

See the full schema, preset expansion matrix, CLI flags, exit codes, **`IssueTrackerAdapter` contract**, and the **[Bring Your Own RFCs / Swapping Out RFC Docs guide](./packages/governance/README.md#bring-your-own-rfcs-swapping-out-rfc-docs)** (including the complete `rfc-manifest.json` Data Contract) in [`packages/governance/README.md`](./packages/governance/README.md).

</details>

---

## 3. Architecture Overview

How the packages connect when combined end-to-end (any vertical slice can be adopted independently):

```mermaid
flowchart TD
    PUB["Problem 5: @build-once-spa/npm-publisher (Topological Publish -> Injected npm Registry -> Consumer .npmrc Sync)"]
    GOV["Problem 6: @build-once-spa/governance (RFC-001..004 Hard Gates, AI Stub/DAG Lint, PR & Cross-Repo Ticket Sync)"]
    CI["Problems 3 & 4: @build-once-spa/deploy-cli (check-quality, build once, stamp version.json, split-cache S3 deploy)"]

    subgraph AWS["Problems 2 & 3: @build-once-spa/cdk-spa-preview (Private Versioned S3 OAC + CloudFront JS 2.0)"]
        S3["S3 Mounts: /previews/pr-N/ (14d lifecycle) | /releases/tag/ (1yr immutable) | / (root)"]
        EDGE["CloudFront Function: Preview Access Gate (403/302) -> Canary Split (0-100%) -> Subpath SPA Rewrite"]
        S3 --> EDGE
    end

    VERIFY["Problem 4: @build-once-spa/deploy-cli verify (SHA parity + bare 302 + deep-link 200 + headless Chromium)"]

    subgraph APP["Problem 1: Client Runtime Boot (Pick Your Bundler + Optional UI Adapter)"]
        BOOT["resolveBasePath() + file:// & Subpath Parity (@build-once-spa/runtime-base-path)"]
        BUNDLER["Webpack: setWebpackPublicPath() OR Vite: buildOnceSpaVitePlugin() (@build-once-spa/vite)"]
        UI["Optional: React (@build-once-spa/react) OR Vue (@build-once-spa/vue) OR Plain JS (none)"]
        BOOT --> BUNDLER --> UI
    end

    PUB -. optional library deps .-> CI
    GOV -. deterministic PR & agent gates .-> CI
    CI --> S3
    EDGE --> VERIFY
    EDGE --> BOOT
```

---

## 4. Quick Start & Local Verification

All automated suites and the local CloudFront + S3 edge simulator run natively on **Node.js `>= 22.18.0`** with zero AWS credentials required:

```bash
# 1. Run full automated verification (41 unit & live HTTP/Chromium tests + quality & publish readiness)
npm test
npm run quality:check
npm run release:check

# 2. Spin up the local CloudFront JS 2.0 + S3 edge simulator (http://127.0.0.1:4173)
npm run dev:edge
```

Open `http://127.0.0.1:4173/`, `http://127.0.0.1:4173/previews/pr-142` (`302 -> /previews/pr-142/`), and `http://127.0.0.1:4173/previews/pr-142/items/99` to test live subpath deep links and `version.json`.

<details>
<summary><b>More Local Commands: Preview Gating, Canary, Example Apps, CDK Synth/Assertions & Publishing</b></summary>

```bash
# Test edge preview token gating (403 / 302 cookie bootstrap) + 50% canary split locally
node tools/local-edge-server/server.mjs --preview-token qa-secret --canary-pct 50
curl -i "http://127.0.0.1:4173/previews/pr-142/"                                  # 403 no-store
curl -i "http://127.0.0.1:4173/previews/pr-142?preview_token=qa-secret"           # 302 + Set-Cookie
curl -s "http://127.0.0.1:4173/version.json?release=canary"                       # Canary manifest

# Build & mount the React or Vue Webpack starter on the local edge simulator
npm install && npm run build
node tools/local-edge-server/server.mjs --dist examples/react-webpack/dist
# Or run HMR dev servers:
npm run dev --workspace=@build-once-spa/example-react-webpack                     # http://localhost:3000
npm run dev --workspace=@build-once-spa/example-vue-webpack                       # http://localhost:3001

# Run AWS CDK CloudFormation assertion tests & synth locally (zero AWS credentials)
npm run test:cdk
npm run synth --workspace=@build-once-spa/example-cdk-app -- -c appName=my-portal -c env=dev

# Plan topological npm publishing across all 8 packages (Changesets + npm-publisher)
npx build-once-spa-publish plan --packages-dir packages --scope @build-once-spa --skip-registry-check
npm run changeset
```

</details>

---

## 5. Repository Layout

```text
packages/
├── runtime-base-path/    # Problem 1 — Core runtime base-path, Webpack publicPath, file:// TV & ES2017 legacy
├── vite-adapter/         # Problem 1 — Vite plugin (experimental.renderBuiltUrl + synchronous <head> bootstrap)
├── react-adapter/        # Problem 1 — Optional React 18+ Context, hook, <StaticImg> & React Router basename
├── vue-adapter/          # Problem 1 — Optional Vue 3 plugin, composable, $assetUrl & Vue Router base
├── cdk-spa-preview/      # Problems 2 & 3 — AWS CDK v2 construct & CloudFront JS 2.0 subpath/gate/canary router
├── deploy-cli/           # Problems 3 & 4 — CI-agnostic stamp, split-cache deploy plan, live verify & PR quality gate
├── npm-publisher/        # Problem 5 — Injectable-registry topological npm publisher & consumer .npmrc sync CLI
├── governance/           # Problems 4 & 6 — Deterministic RFC-001..007 scoring, AST lint, changeset/ticket ports & MCP
└── agentic/              # Problem 6 — Portable .ai/ context sync, C0-C3/F0-F3 router, privacy handoffs & telemetry
examples/
├── clinical-portal/      # Live Healthcare / HIPAA ABAC & PM-clear 7-probe boundary audit demo (/)
├── mission-console/      # Live Defense FMV 4-enclave air-gap & PM-clear boundary audit demo (/defense/)
├── pnl-explorer/         # Live Global Financial PnL (50K virtualized grid) & Forecast Calibration demo (/finance/)
├── bio-imaging/          # Live WebGL GLSL 16-bit Shepp-Logan, 3D B-DNA Helix & 4.00x 2-bit DNA Lab (/bio/)
├── shared/               # Deterministic Display Matrix, Shift+D dogfood drawer, Guided Tour & 6-Role Switcher
├── react-webpack/        # React + Webpack 5 starter (async bootstrap pattern)
├── vue-webpack/          # Vue 3 + Webpack 5 starter (async bootstrap pattern)
└── cdk-app/              # Deploy-ready AWS CDK v2 stack + aws-cdk-lib/assertions template tests
tools/
├── local-edge-server/    # Zero-dependency local CloudFront JS 2.0 + S3 simulator & SPA fixtures
├── lint-rfc001.ts        # Strict TypeScript AST linter (RFC-001 §4/§7/§7.5/§8)
├── check-coverage-gate.ts # Scoped coverage safety-floor gate (lines/branches/functions)
└── check-publish-readiness.ts
docs/                     # Diataxis hub (README.md, agent-setup.md, tutorials/, how-to/, reference/, explanation/, adr/, demo/assets/)
llms.txt                  # Compact machine-readable documentation & package index for AI agents
DEMO.md                   # Complete screenshot-first walkthrough covering all 7 packages
tests/integration/        # Live HTTP + headless Chromium integration tests
.github/
├── workflows/            # build-once-delivery.yml, rfc-compliance.yml, ticket-sync.yml, release.yml, reusable-*.yml
├── rulesets/             # main-branch-protection.json (PR & main merge-gate ruleset)
└── CODEOWNERS            # Required reviewer ownership for main branch protection
```

---

## License

MIT — see [LICENSE](./LICENSE).

---

## Where to Go Next

- **Status:** You have the full platform architecture, problem/ROI breakdown, and package guide.
- **Next Logical Steps:** [**📚 Docs Hub (Diataxis) →**](./docs/README.md) &nbsp;·&nbsp; [**🤖 AI Operator Playbook →**](./docs/how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Visual Demo →**](./DEMO.md) &nbsp;·&nbsp; [**🤝 Contributing →**](./CONTRIBUTING.md)
