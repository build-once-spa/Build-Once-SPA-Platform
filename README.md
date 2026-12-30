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
> **Plain-Language Key Terms:** **Build-Once Artifact Promotion** = build your frontend once per Git commit and ship that exact tested zip to PR previews, staging, and production instead of rebuilding per environment · **Runtime Base-Path** = figuring out whether the app lives at `/` or `/previews/pr-42/` at page load instead of hardcoding it at compile time · **Continuous `[0, 1]` Typing Topology** = a dimmer switch letting legacy folders stay permissive while new/changed code ratchets up toward strict typing across TypeScript, JavaScript, Python, C#/ASP.NET, and C++ · **SARIF 2.1.0** = a universal static-analysis report format spoken by `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, and ESLint · **CloudFront OAC** = AWS CDN access control keeping S3 100% private while serving public/gated HTTPS traffic.
>
> **Authoring vs. Governance Positioning:** Every `@build-once-spa/*` package is **authored in maximum-strict TypeScript** (consumable by both plain JavaScript and strict TypeScript applications); `@build-once-spa/governance` **configurably governs repositories across a continuous `[0, 1]` typing topology** from dynamic/legacy to maximum-strict across **Web (TS/JS), Python, C#/ASP.NET, and C++**.

<details>
<summary><b>Table of Contents</b></summary>

- [Live 4-Demo Subpath Showcase & Constrained-App Parity](#live-4-demo-subpath-showcase)
- [1. Real-World Problem Cases, Solutions & ROI Summary](#1-real-world-problem-cases-solutions--roi-summary)
- [2. Packages & Drop-In Guide](#2-packages--drop-in-guide)
- [3. Architecture Overview](#3-architecture-overview)
- [4. Quick Start & Local Verification](#4-quick-start--local-verification)
- [5. Repository Layout](#5-repository-layout)
- [License](#license)

</details>

---

## Live 4-Demo Subpath Showcase

All four production demos compile **once** with `@build-once-spa/vite` + `@build-once-spa/runtime-base-path`, mount under subpath prefixes via `deploy-cli stamp-static`, share the **Dismissible Interactive Guided Walkthrough (`RFC-005 Section 2.5`)**, **4-Control Layout Dogfooding Drawer (`Shift+D`)**, and **6-Role Stakeholder Switcher**, and are verified post-deploy by headless Chromium:

| Live Subpath Demo | Vertical & Primary Proof | Core Technical Capabilities | Post-Deploy Verification |
| :--- | :--- | :--- | :--- |
| [**`/` (Clinical Portal) ↗**](https://build-once-spa-platform.web.app/) | Healthcare / HIPAA & GovCloud Enclave | Live subpath `fetch()` SHA-256 proof, Sky-High Admin → Isolated IAM `dynamodb:LeadingKeys` 7-probe ABAC console, Private AWS vs. PaaS cost calculator | `deploy-cli verify --browser` + `[SPEC-BIZ-001]` |
| [**`/defense/` (Defense FMV Console) ↗**](https://build-once-spa-platform.web.app/defense/) | Air-Gapped GovCloud IL4/5 & SCIF | 4-Enclave boundary audit (`NIPR`, `GovCloud 403`, `SCIF 0-Egress`, `file://`), zero-iframe offline 24fps Daylight/FLIR FMV telemetry & anomaly export | `deploy-cli verify --browser` + `[SPEC-BIZ-002]` |
| [**`/finance/` (Financial PnL & Forecast Explorer) ↗**](https://build-once-spa-platform.web.app/finance/) | Quant FinTech & AI Forecasting | 50,000-row virtualized multi-region PnL pivot grid (~26 DOM nodes at 60fps), synchronized Intraday PnL & 10-decile Calibration charts, Naive vs. TypedArray SoA benchmark | `deploy-cli verify --browser` + `[SPEC-BIZ-003]` |
| [**`/bio/` (WebGL Bio-Imaging & DNA Lab) ↗**](https://build-once-spa-platform.web.app/bio/) | Computational Biology & Medical Imaging | Zero-Three.js (`<= 35 kB` gz) WebGL GLSL 16-bit Shepp-Logan phantom slice viewer, 3D B-DNA double helix, 64-codon mutation lab & `4.00×` 2-bit DNA codec | `deploy-cli verify --browser` + `[SPEC-BIZ-004]` |

> Full **6-Role Value Breakdown** *(Product Designer, Staff Engineer, EM/PM, CTO, Founder/CEO, Researcher)* and **Smart TV vs. Healthcare Parity Matrix**: [**Platform ROI & Problem Cost Matrix →**](./docs/reference/platform-roi-and-problem-matrix.md).

---

## 1. Real-World Problem Cases, Solutions & ROI Summary

Every package in this monorepo eliminates a concrete operational failure mode seen in production Smart TV, streaming, and regulated healthcare/enterprise SPA deployments.

### Problem 1 — Rebuilding Per Environment Breaks Release Parity, Subpath Deep Links & Legacy Boot
- **Failure Mode:** Rebuilding with compile-time `PUBLIC_URL` invalidates QA/ATO SHA parity between Smart TV `file://` `.wgt`/`.ipk` builds or hospital reverse-proxy EHR subpaths (`/ehr/intake/`) and production, while missing `globalThis` guards crash Chromium 53–70 WebViews.
- **Solution:** Compile **one immutable artifact per Git commit SHA** ([Twelve-Factor Factor V](https://12factor.net/build-release-run)), resolve the mount prefix dynamically (`override` > `window.__BUILD_ONCE_BASE_PATH__` > `<meta>` > `mountPatterns` > `'/'`), sanitize open redirects (`//evil.example`), fall back to `./` and `#/` on `file://`, and ship an ES2017 `./legacy` build.
- **Drop-In Packages:** **Pick 1 bundler:** [`@build-once-spa/runtime-base-path`](./packages/runtime-base-path/README.md) *(Webpack / Plain JS / ES2017 `./legacy`)* **OR** [`@build-once-spa/vite`](./packages/vite-adapter/README.md) · **Optional UI adapter *(0 or 1)*:** [`@build-once-spa/react`](./packages/react-adapter/README.md) **OR** [`@build-once-spa/vue`](./packages/vue-adapter/README.md).

### Problem 2 — Shared Lower Environments Collide, Previews Leak & Third-Party SaaS Hosts Are Blocked
- **Failure Mode:** Teams overwrite one shared `dev`/`stg` bucket every afternoon, while studio DRM and HIPAA/PHI portals forbid third-party edge SaaS hosting (`$30K–$54K/yr` Enterprise PaaS).
- **Solution:** Provision **100% AWS-account-resident per-PR HTTPS previews** (`/previews/pr-142/`) on private versioned S3 (`BLOCK_ALL`) + CloudFront OAC + JS 2.0 CloudFront Functions (`302` normalization, `403 no-store` preview gate, TV-friendly `?preview_token` cookie bootstrap, and 14-day S3 lifecycle expiry)—or deploy `$0/mo` via GCP Firebase Spark + keyless OIDC.
- **Drop-In Package:** [`@build-once-spa/cdk-spa-preview`](./packages/cdk-spa-preview/README.md) (`BuildOnceSpaConstruct`, `CodeArtifactRegistryConstruct`).

### Problem 3 — Stale `index.html`, Deleted-Chunk Outages & Canary Cache Poisoning
- **Failure Mode:** Uniform CDN TTLs serve cached `index.html` pointing at deleted JS chunks (`404` white screens), while naive canary splits poison CloudFront caches between stable and canary users.
- **Solution:** Enforces [RFC 8246](https://www.rfc-editor.org/rfc/rfc8246) split caching (`max-age=31536000, immutable` for hashed assets vs. `60–300s, must-revalidate` for `index.html`/`version.json`), deterministic IP/cookie/`?release=canary` root splitting with isolated `HtmlEntryCachePolicy` keys, and instant `/releases/<tag>/` rollbacks.
- **Drop-In Packages:** [`@build-once-spa/cdk-spa-preview`](./packages/cdk-spa-preview/README.md) + [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md).

### Problem 4 — Opaque CI Pipelines, Unverified Deploys & Cross-Repo RFC Drift
- **Failure Mode:** Bash scripts buried in CI YAML cannot run locally, miss stale SHA rollouts, and let coding standards quietly regress across repositories.
- **Solution:** Zero-dependency, CI-agnostic CLI (`stamp`, `stamp-static`, `plan`, `deploy`, `verify --browser`, `lint`, `coverage-gate`, `check-quality`, `rfc-rules`, and injectable `rfc-score` syncing pinned `rules/rfc-manifest.json` releases) plus a local CloudFront + S3 edge simulator (`npm run dev:edge`).
- **Drop-In Package:** [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md).

### Problem 5 — Hardcoded npm Registries, Out-of-Order Multi-Package Publishes & Supply-Chain Drift
- **Failure Mode:** Publishing 14+ shared component packages manually breaks dependency ordering, fails retries on existing versions, and risks leaking `.npmrc` tokens.
- **Solution:** Topologically sorts workspaces (with cycle detection), validates `dist/`, skips already-published versions idempotently, emits secret-free `${ENV_VAR}` `.npmrc` configs, and pairs with `CodeArtifactRegistryConstruct` (`npmjs.org`, GitHub Packages, Verdaccio, Artifactory, AWS CodeArtifact).
- **Drop-In Package:** [`@build-once-spa/npm-publisher`](./packages/npm-publisher/README.md).

### Problem 6 — Coordinated Multi-Agent AI Engineering Drift, Stub Leakage & Merge Collisions
> [!NOTE]
> **Scope Boundary:** `Build-Once-SPA-Platform` is **not** an LLM runtime or prompt framework. It provides the **deterministic verification harness, isolation boundaries, and cross-repo governance layer** required to run parallel coding agents (`Antigravity`, `OpenCode`, `Gemini CLI`, `Claude Code`, `Codex`, `Cursor`) safely across production repos.

- **Solution:**
  - **Deterministic Hard Gates Only (`RFC-004` + `@build-once-spa/governance`):** Evaluates every PR against pinned `engineering-rfcs@v2.49` (`98` rules: `43` static mechanical + `55` semantic across `7` RFCs; `FM-1`/`FM-2`: zero flaky LLM judges in CI), blocking placeholder stubs (`RFC-004 Section 3.6`), strict-TS escapes, circular DAG imports, oversized modules (`> 250 LOC`), and `v2.49` structural/docs/handoff drift—plus polyglot `[0, 1]` typing topology & `--sarif-in` SARIF 2.1.0 ingestion.
  - **Closed-Loop 5-State Delivery FSM (`ticket-delivery` + `verify --browser`):** Tickets stay in `delivery:merged-pending-prod` after merge until headless browser verification proves the live origin serves the new SHA (`delivery:live-verified`), or automatically reopen as `delivery:verification-failed`.
- **Drop-In Packages:** [`@build-once-spa/governance`](./packages/governance/README.md) + [`@build-once-spa/agentic`](./packages/agentic/README.md) + [`@build-once-spa/deploy-cli`](./packages/deploy-cli/README.md).

### Before vs. After Cumulative Savings Summary *(12-Engineer Team Baseline)*

| Metric | Before (Status Quo) | After (`Build-Once-SPA-Platform`) | Net Delta (Year 1 / 3-Year) |
| :--- | :--- | :--- | :--- |
| **Infra & SaaS Spend** | `$30K–$54K/yr` Enterprise PaaS + extra CI/staging | `$0.05–$1.50/mo` AWS free-tier floor (`$0.00/mo` Firebase Spark / Pages) | **`~$35.2K–$63.5K/yr`** / **`~$105.6K–$190.6K` 3-yr** |
| **Engineering & QA Capacity** | `~1,715–1,810+ hrs/yr` lost to rebuilds, staging queues, drift & agent rework | Automated promotion, parallel `/previews/pr-N/` & deterministic hard gates | **`~1,715–1,810+ hrs/yr`** / **`~5,150+ hrs` 3-yr** |

> Full Problem 1–6 calculations, monthly AWS line items, and trade-offs: [**Platform ROI & Problem Cost Matrix →**](./docs/reference/platform-roi-and-problem-matrix.md).

---

## 2. Packages & Drop-In Guide

Each package owns one focused responsibility with its own standalone **`README.md`** and **`DEMO.md`**:

| Package | Problem Solved | When to Install *(Pick Only What You Need)* | Docs & Walkthrough |
| :--- | :--- | :--- | :--- |
| **`@build-once-spa/runtime-base-path`** | Problem 1 | **Webpack 5, Plain JS, Web Components, Smart TVs, clinical kiosks, or legacy browsers (`./legacy`)** *(pulled in automatically by `vite`, `react`, `vue`)* | [README](./packages/runtime-base-path/README.md) · [DEMO](./packages/runtime-base-path/DEMO.md) |
| **`@build-once-spa/vite`** | Problem 1 | **Vite 4+ apps only** *(replaces Webpack's `setWebpackPublicPath` entry split)* | [README](./packages/vite-adapter/README.md) · [DEMO](./packages/vite-adapter/DEMO.md) |
| **`@build-once-spa/react`** | Problem 1 | **React 18+ apps only** *(optional; skip for Vue or plain JS)* | [README](./packages/react-adapter/README.md) · [DEMO](./packages/react-adapter/DEMO.md) |
| **`@build-once-spa/vue`** | Problem 1 | **Vue 3 apps only** *(optional; skip for React or plain JS)* | [README](./packages/vue-adapter/README.md) · [DEMO](./packages/vue-adapter/DEMO.md) |
| **`@build-once-spa/cdk-spa-preview`** | Problems 2 & 3 | **AWS S3 + CloudFront hosting** *(drop into `infra/` or a shared IaC repo)* | [README](./packages/cdk-spa-preview/README.md) · [DEMO](./packages/cdk-spa-preview/DEMO.md) |
| **`@build-once-spa/deploy-cli`** | Problems 3 & 4 | **CI/CD SPA stamping, deploy plans, live HTTP/Chromium verification & PR quality gates** | [README](./packages/deploy-cli/README.md) · [DEMO](./packages/deploy-cli/DEMO.md) |
| **`@build-once-spa/npm-publisher`** | Problem 5 | **Multi-package npm publishing & consumer `.npmrc` sync** | [README](./packages/npm-publisher/README.md) · [DEMO](./packages/npm-publisher/DEMO.md) |
| **`@build-once-spa/governance`** | Problems 4 & 6 | **Deterministic `RFC-001..007` scoring (`v2.49`: `98` rules / `43` static mechanical), AST lint, changeset/ticket ports & `<= 600`-token MCP server** | [README](./packages/governance/README.md) · [DEMO](./packages/governance/DEMO.md) · [RFC-004 ↗](https://github.com/bbcawodu/engineering-rfcs/blob/main/rfcs/rfc-004/README.md) |
| **`@build-once-spa/agentic`** | Problem 6 | **Portable `.ai/` context compilation, `RFC-007` focused profiles, 11-target `C0–C3`/`F0–F3` router, privacy-guarded `handoff` + telemetry** | [README](./packages/agentic/README.md) · [AI Playbook](./docs/how-to/ai-assisted-development.md) · [ADR-0001](./docs/adr/0001-agentic-package-and-repo-topology.md) |

<details>
<summary><b>Drop-In Guide for Problem 6 — 3-Step Multi-Agent & Org Governance Setup (`@build-once-spa/governance`)</b></summary>

```bash
# 1. Install the deterministic governance CLI in any repository
npm install -D @build-once-spa/governance

# 2. Add build-once-spa.config.ts and run deterministic AST + v2.49 RFC scoring
npx build-once-gov lint --root .
npx build-once-gov rfc-score --root . --ref v2.49 --base origin/main --format markdown
npx build-once-gov rfc-score --root . --ref v2.49 --language python --runtime fastapi --typing-strictness 0.7 --sarif-in reports/mypy.sarif --format markdown

# 3. Wire PR merge & cross-repo ticket sync in GitHub Actions
npx build-once-gov check-changeset --repo "$GITHUB_REPOSITORY" --pr "$PR_NUMBER"
npx build-once-gov sync-parent-issue --repo "$GITHUB_REPOSITORY" --issue "$ISSUE_NUMBER"
```

See the full schema, preset matrix, and **`rfc-manifest.json` Data Contract** in [`packages/governance/README.md`](./packages/governance/README.md) and [`docs/reference/governance-config-contract.md`](./docs/reference/governance-config-contract.md).

</details>

---

## 3. Architecture Overview

```mermaid
flowchart TD
    PUB["Problem 5: @build-once-spa/npm-publisher (Topological Publish -> Injected npm Registry -> Consumer .npmrc Sync)"]
    GOV["Problem 6: @build-once-spa/governance (RFC-001..007 Hard Gates, AI Stub/DAG Lint, PR & Cross-Repo Ticket Sync)"]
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
# 1. Run full automated verification (unit & live HTTP/Chromium tests + quality & publish readiness)
npm test
npm run quality:check
npm run release:check

# 2. Spin up the local CloudFront JS 2.0 + S3 edge simulator (http://127.0.0.1:4173)
npm run dev:edge
```

Open the local simulator endpoints in Chrome to test live subpath deep links and `version.json`: [Local Root Mount (127.0.0.1:4173)](http://127.0.0.1:4173/), [Bare Prefix Redirect (`302 -> /previews/pr-142/`)](http://127.0.0.1:4173/previews/pr-142), and [Subpath Deep Link (`/previews/pr-142/items/99`)](http://127.0.0.1:4173/previews/pr-142/items/99).

> **VS Code / IDE TypeScript References:** Run `npm install` and `npm run build` to emit `packages/*/dist/*.d.ts`, then run **TypeScript: Restart TS Server** (`Cmd+Shift+P`) if the editor was opened beforehand.

<details>
<summary><b>More Local Commands: Preview Gating, Canary, Example Apps, CDK Synth & Publishing</b></summary>

```bash
# Test edge preview token gating (403 / 302 cookie bootstrap) + 50% canary split locally
node tools/local-edge-server/server.ts --preview-token qa-secret --canary-pct 50
curl -i "http://127.0.0.1:4173/previews/pr-142/"                                  # 403 no-store
curl -i "http://127.0.0.1:4173/previews/pr-142?preview_token=qa-secret"           # 302 + Set-Cookie
curl -s "http://127.0.0.1:4173/version.json?release=canary"                       # Canary manifest

# Build & mount starters, run CDK assertions, or plan topological npm publishing
npm install && npm run build
npm run test:cdk
npx build-once-spa-publish plan --packages-dir packages --scope @build-once-spa --skip-registry-check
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
examples/                 # clinical-portal (/), mission-console (/defense/), pnl-explorer (/finance/), bio-imaging (/bio/), shared/, react-webpack/, vue-webpack/, cdk-app/
tools/                    # local-edge-server/, lint-rfc001.ts, check-coverage-gate.ts, check-publish-readiness.ts
docs/                     # Diataxis hub (README.md, agent-setup.md, tutorials/, how-to/, reference/, explanation/, adr/, demo/assets/)
llms.txt                  # Compact machine-readable documentation & package index for AI agents
DEMO.md                   # Screenshot-first walkthrough covering all 7 packages
tests/integration/        # Live HTTP + headless Chromium integration tests
.github/                  # workflows/ (build-once-delivery.yml, rfc-compliance.yml, ticket-sync.yml, release.yml, reusable-*.yml), rulesets/, CODEOWNERS
```

---

## License

MIT — see [LICENSE](./LICENSE).

---

## Where to Go Next

- **Status:** You have the platform overview, problem/solution guide, and package index.
- **Next Logical Steps:** [**📚 Docs Hub (Diataxis) →**](./docs/README.md) &nbsp;·&nbsp; [**💰 Full ROI & Problem Matrix →**](./docs/reference/platform-roi-and-problem-matrix.md) &nbsp;·&nbsp; [**🤖 AI Operator Playbook →**](./docs/how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Visual Demo →**](./DEMO.md) &nbsp;·&nbsp; [**🤝 Contributing →**](./CONTRIBUTING.md)
