<div align="center">

# Visual Walkthrough & Demo Guide

**Part of the [Build-Once SPA Platform](./README.md) — Screenshot-first happy paths, sad paths & automated guardrails across all `@build-once-spa/*` packages**

[![Platform README](https://img.shields.io/badge/Docs-Platform%20README-0ea5e9.svg)](./README.md)
[![Packages Covered: 7/7](https://img.shields.io/badge/Packages%20Covered-7%2F7-22c55e.svg)](#individual-package-walkthroughs)
[![Tests: 138+ Passing](https://img.shields.io/badge/Tests-138%2B%20Unit%2FE2E%2FCDK-6366f1.svg)](#deep-walkthrough-spokes-tutorials-02--03)

**Jump to:** &nbsp; [**☁️ Live Interactive Consoles →**](#sky-high-control-plane-overview--live-interactive-boundary-consoles) &nbsp;·&nbsp; [**📦 Package Walkthroughs →**](#individual-package-walkthroughs) &nbsp;·&nbsp; [**✅ Coverage Matrix →**](#coverage-matrix-happy-paths--sad-paths) &nbsp;·&nbsp; [**🖼️ Visual Proof Highlights →**](#visual-proof-highlights) &nbsp;·&nbsp; [**🎤 Presenter Guide →**](#step-by-step-3-minute-demo-instructions-presenter-guide) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> Every screenshot, HTTP header, and live browser proof in this walkthrough was verified against this repository's compiled `dist/` bundles, local CloudFront + S3 edge simulator (`tools/local-edge-server/server.ts`), headless Chromium E2E gate (`tests/integration/liveBrowserE2E.test.ts`), `@build-once-spa/deploy-cli`, and `@build-once-spa/npm-publisher`—zero AWS credentials or external npm registries required.
>
> **Plain-Language Key Terms:** **Sky-High Control-Plane Baseline ("God-View")** = showing the entire multi-tenant or multi-enclave inventory first before isolating into a single restricted role or environment so the blast radius is undeniable · **Canary Cache-Key Variance** = varying CloudFront's HTML cache key on `spa_release_channel` and `?release=` so canary pages can never leak to stable users.

---

## Sky-High Control-Plane Overview & Live Interactive Boundary Consoles

Both live interactive POCs built with this platform follow the **Overview-to-Isolation Boundary Proof Standard**: start from a **Sky-High Control-Plane View** showing every site, enclave, group, and role in one shared system, then drop into any isolated scope to trigger adversarial cross-tenant, cross-role, or edge-gate probes and inspect the exact `ALLOW` / `DENY` enforcement trace.

- [**Regulated Healthcare / Multi-Tenant IAM `LeadingKeys` ABAC Portal (Live) ↗**](https://build-once-spa-platform.web.app/)
- [**Defense / GovCloud 4-Enclave Promotion & Offline EO/IR Flight-Test Console (Live) ↗**](https://build-once-spa-platform.web.app/defense/)

| Boundary Surface | Stage 1: Sky-High Baseline ("God-View") | Stage 2: Isolated Scope Projection | Stage 3: Active Adversarial Probe | Stage 4: Blast-Radius Contrast |
| :--- | :--- | :--- | :--- | :--- |
| **Multi-Hospital / Enclave Data (`examples/clinical-portal`)** | Super-Admin table showing all 4 sites, 6 roles & exact `PK=TENANT#*` keys | Drop into any Site Admin, Care Coordinator, Auditor, or Anonymous PR Viewer to see **Allowed** vs. **Redacted / Partition-Blocked** rows | Click `Attempt Cross-Tenant Read` on any redacted row or run the 7-probe suite → live `HTTP 403 IAM_LEADING_KEYS_DENY` / `RBAC_ROLE_DENY` trace | Naive SQL/app `WHERE tenant_id` leaks everything on 1 bug; AWS IAM `LeadingKeys` blocks cross-tenant queries at infrastructure level |
| **4-Enclave Low-to-High Delivery (`examples/mission-console`)** | Sky-High Matrix showing NIPR Dev, GovCloud IL4/5 Preview, Air-Gapped SCIF & `file://` Rig sharing 1 live `SHA-256` | Isolate any single enclave to inspect its live browser URL, resolved asset path & edge posture | Fire `Probe Active Enclave Security Boundary` or `Verify All 4 Enclave Boundaries` → `HTTP 403` GovCloud gate & `0 Egress` air-gap proof | Hardcoded `/assets/` SPAs 404 on subpaths and force 4 rebuilds that invalidate ATO hashes |
| **Edge Routing & PR Previews ([Demos 1–3](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md))** | Root `/`, `/previews/pr-142/`, `/releases/v2.5.0-rc1` sharing one S3 origin & identical `commitSha` | Switch between public root, gated preview, and deterministic canary traffic splits | Hit `/previews/pr-142/` without cookie (`403 no-store`) or `/assets/missing.js` (`404 text/plain`, never HTML) | Prevents preview leaks, cache poisoning between stable/canary, and opaque HTML-for-JS boot crashes |

---

## Why This Demo Is Screenshot-First

1. **Zero environmental failure modes:** Curated screenshots and verified terminal captures never stall on Wi-Fi drops, stale cookies, or port collisions during an architecture review.
2. **Instant side-by-side happy vs. sad comparison:** Comparing root `/`, hard-refreshed `/previews/pr-142/items/99`, edge `403`, `302` cookie bootstrap, cache-varied Canary splits, and fail-fast `deploy-cli` catches takes seconds sequentially.
3. **100% reproducible on demand:** Every HTTP probe and CLI command lives in the [**Live Runbook →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md#optional-live-runbook-interactive-local-execution).

---

## Individual Package Walkthroughs

| Package | Individual Walkthrough | Standalone Guide | Key Flows Demonstrated |
| :--- | :--- | :--- | :--- |
| **`@build-once-spa/runtime-base-path`** | [`packages/runtime-base-path/DEMO.md`](./packages/runtime-base-path/DEMO.md) | [README](./packages/runtime-base-path/README.md) | `/` vs `/previews/pr-142/items/99`, open-redirect sanitization, `file://` TV fallback, ES2017 `./legacy` |
| **`@build-once-spa/react`** | [`packages/react-adapter/DEMO.md`](./packages/react-adapter/DEMO.md) | [README](./packages/react-adapter/README.md) | `RuntimeBasePathProvider`, `getReactRouterBasename()`, `<StaticImg>`, Webpack bootstrap guardrails |
| **`@build-once-spa/vue`** | [`packages/vue-adapter/DEMO.md`](./packages/vue-adapter/DEMO.md) | [README](./packages/vue-adapter/README.md) | `createRuntimeBasePathPlugin()`, `getVueRouterBase()`, `$assetUrl`/`$basePath`, standalone composable |
| **`@build-once-spa/vite`** | [`packages/vite-adapter/DEMO.md`](./packages/vite-adapter/DEMO.md) | [README](./packages/vite-adapter/README.md) | `experimental.renderBuiltUrl` JS vs CSS/HTML/SSR, `<head>` bootstrap, `file://` parity, identifier guard |
| **`@build-once-spa/cdk-spa-preview`** | [`packages/cdk-spa-preview/DEMO.md`](./packages/cdk-spa-preview/DEMO.md) | [README](./packages/cdk-spa-preview/README.md) | Edge `403` vs `?preview_token` `302` cookie bootstrap, cache-safe canary, CDK CloudFormation assertions |
| **`@build-once-spa/deploy-cli`** | [`packages/deploy-cli/DEMO.md`](./packages/deploy-cli/DEMO.md) | [README](./packages/deploy-cli/README.md) | `check-quality`, `rfc-score` (`v2.49`: `98` rules / `43` static), `stamp`, split-cache `plan`, live HTTP + Chromium `verify` |
| **`@build-once-spa/npm-publisher`** | [`packages/npm-publisher/DEMO.md`](./packages/npm-publisher/DEMO.md) | [README](./packages/npm-publisher/README.md) | Secret-free `render-npmrc`, topological `plan`, idempotent `publish`, consumer sync, cycle catch |

---

## Coverage Matrix: Happy Paths & Sad Paths

| Demo | Packages | Happy Paths Demonstrated | Sad Paths & Guardrails Demonstrated | Full Walkthrough |
| :--- | :--- | :--- | :--- | :--- |
| **Demo 1 — Subpath Boot** | `runtime-base-path`, `cdk-spa-preview` | Root `/`, bare-prefix `302`, hard-refreshed `/previews/pr-142/items/99` (identical `commitSha`), async chunks | Missing static asset returns clean `404` (never `index.html`); open-redirect (`//evil.example`) & dot-traversal sanitization | [**Tutorial 02 →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md#demo-1--runtime-base-path-subpath-deep-links-and-missing-asset-guardrails) |
| **Demo 2 — Preview Gate** | `cdk-spa-preview`, `deploy-cli` | One-time `?preview_token` `302` + `HttpOnly; Secure` cookie bootstrap -> unlocked deep link; public `/` & `/releases/*` stay open | Missing token -> edge `403` (`no-store`); wrong token -> edge `403` (`no-store`), zero S3 origin hits | [**Tutorial 02 →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md#demo-2--edge-preview-access-gating-and-tv-friendly-cookie-bootstrap) |
| **Demo 3 — Cache-Safe Canary** | `cdk-spa-preview` | Transparent root `/` serving `/releases/v2.5.0-rc1` (`?release=canary`), IP split, sticky cookie, zero-rebuild rollback | Canary never hijacks `/previews/*` or `/releases/*`; `HtmlEntryCachePolicy` prevents CDN cache poisoning | [**Tutorial 02 →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md#demo-3--cache-safe-canary-progressive-rollout-at-root-) |
| **Demo 4 — Deploy CLI** | `deploy-cli` | `check-quality` pass, zero-credential split-cache `plan`, 3/4-probe live `verify` pass, 15-line `workflow_call` | `verify` catches SHA drift (`ok: false`); `check-quality` rejects incomplete PR templates; CDK rejects partial domain params | [**Tutorial 03 →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md#demo-4--ci-agnostic-deploy-plans-live-smoke-verification-and-quality-gates) |
| **Demo 5 — Smart TV & CDK** | `runtime-base-path`, `cdk-spa-preview` | Packaged `file://` relative `./` assets & `#/` redirects, ES2017 legacy bundle, CloudFormation assertions | Prevents TV OS `/` crashes, Chromium 53–70 `globalThis` crashes, and S3/CloudFront security drift | [**Tutorial 03 →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md#demo-5--packaged-smart-tv-file-legacy-chromium-and-cdk-assertions) |
| **Demo 6 — Vite/React/Vue** | `vite`, `react`, `vue` | `buildOnceSpaVitePlugin()` chunk URLs + `<head>` bootstrap; React `<StaticImg>` / Router; Vue `$assetUrl` | Rejects unsafe `resolverGlobalName` injection; safe fallback outside Provider/Plugin | [**Tutorial 03 →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md#demo-6--vite-build-once-plugin-and-react--vue-framework-adapters) |
| **Demo 7 — npm Publisher** | `npm-publisher` | Secret-free scoped `render-npmrc`, Kahn topological `plan`, idempotent `skip-existing`, consumer sync | Rejects circular package deps, unbuilt `dist/`, non-HTTP(S) registry URLs & missing registry versions | [**Tutorial 03 →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md#demo-7--injectable-registry-topological-npm-publishing-and-consumer-sync) |

---

## Visual Proof Highlights

All 5 Chromium captures below come from the **exact same compiled bundle** (`v2.4.0-stable`, `commitSha: 1111aaaa2222bbbb`) plus `v2.5.0-rc1` canary (`commitSha: 2222bbbb3333cccc`). Inspect every HTTP header, JSON payload, and diagnostic table in [**Tutorial 02 →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md).

### 1. Root Mount (`/`) vs. Hard-Refreshed PR Deep Link (`/previews/pr-142/items/99`)
![Root production mount rendering at / with resolvedBasePath "/" and async chunk loaded](./docs/demo/assets/01-root-mount.png)
![Hard-refreshed PR preview deep link rendering at /previews/pr-142/items/99 with resolvedBasePath "/previews/pr-142" and webpackPublicPath "/previews/pr-142/"](./docs/demo/assets/02-pr-preview-deep-link.png)

### 2. Edge Preview Gate (`403 no-store`) -> Cookie Bootstrap (`302`) -> Unlocked Preview
![Unauthorized request to /previews/pr-142/ blocked at CloudFront edge with 403 plain-text response](./docs/demo/assets/03-preview-gate-403.png)
![Unlocked PR preview rendering at /previews/pr-142/items/99 after 302 cookie bootstrap with query token stripped](./docs/demo/assets/03b-preview-unlocked-after-302.png)

### 3. Cache-Safe Canary Rollout at Root (`/?release=canary`)
![Canary release v2.5.0-rc1 served transparently at root / with cacheKeyVariance diagnostics](./docs/demo/assets/04-canary-override.png)

---

## Deep Walkthrough Spokes (Tutorials 02 & 03)

- [**Tutorial 02 — Edge Routing, Preview Gating & Canary Walkthrough (Demos 1–3) →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md) — Full HTTP headers, `normalizeBasePath` JSON sanitization output, `?preview_token` `302 Set-Cookie` trace, and canary preview-isolation headers.
- [**Tutorial 03 — Deploy CLI, Smart TV, Adapters & Publishing Walkthrough (Demos 4–7) →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md) — Full `deploy-cli` JSON plans/verifications, SHA-drift catch, CDK domain validation error, Smart TV/adapter proofs, `npm-publisher` topological plan, **Technical FAQ**, and **Optional Live Runbook**.

---

## Step-by-Step 3-Minute Demo Instructions (Presenter Guide)

1. **`0:00 – 0:30` | Frame the Real-World Problems:** Open [DEMO.md](./DEMO.md), anchor on the **Coverage Matrix**, and contrast compile-time `PUBLIC_URL` rebuilds + shared staging collisions against single-SHA promotion.
2. **`0:30 – 1:30` | Walk Demo 1 (Happy + Sad Subpath Paths):** Compare Screenshots `01-root-mount.png` and `02-pr-preview-deep-link.png` (`commitSha: 1111aaaa2222bbbb` identical across both mounts), then show the `404` static-asset and open-redirect guardrails in Tutorial 02.
3. **`1:30 – 2:15` | Walk Demo 2 & Demo 3 (Edge Security + Canary Isolation):** Walk `403 no-store` -> `?preview_token` `302 Set-Cookie` -> `03b-preview-unlocked-after-302.png`, then show `04-canary-override.png` (`/?release=canary` with isolated `HtmlEntryCachePolicy`).
4. **`2:15 – 3:00` | Walk Demos 4–7 (CLI Gates, Smart TV, Adapters & Publishing):** Show `deploy-cli` `plan`/`verify` SHA-drift catch, `file://` Smart TV + Vite/React/Vue parity, and `npm-publisher` topological DAG planning in Tutorial 03.

---

## Where to Go Next

- **Status:** **Visual Demo Hub Complete** — proceed to Tutorial 02 or Tutorial 03 for full HTTP/CLI captures and live runbook commands.
- **Next Logical Steps:** [**Tutorial 02: Edge & Canary Proofs →**](./docs/tutorials/02-edge-routing-and-canary-walkthrough.md) &nbsp;·&nbsp; [**Tutorial 03: CLI, TV & Publishing →**](./docs/tutorials/03-cli-smart-tv-and-publishing-walkthrough.md) &nbsp;·&nbsp; [**🏠 Back to Platform README →**](./README.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](./CODEBASE_TOUR.md)
