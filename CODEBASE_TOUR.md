<div align="center">

# Codebase Tour — `build-once-spa-platform`

**10-minute guided map across all 9 packages and 4 system planes: from runtime base-path boot and multi-cloud hosting to deterministic RFC governance and multi-tool AI orchestration.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Packages: 9](https://img.shields.io/badge/Packages-9%20%40build--once--spa%2F*-0ea5e9.svg)](#3-subsystem-deep-dive-map-all-9-packages--4-live-demos)

**Jump to:** &nbsp; [**← Root README**](./README.md) &nbsp;·&nbsp; [**📚 Docs Hub (Diataxis) →**](./docs/README.md) &nbsp;·&nbsp; [**🏛️ Domain Model →**](./docs/explanation/architecture-and-domain-model.md) &nbsp;·&nbsp; [**🤖 AI Playbook →**](./docs/how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🎬 Visual Demo →**](./DEMO.md)

</div>

---

## 1. The 60-Second Mental Model (4 Concentric Planes)

1. **Plane 1 — Client Runtime & Bundler Boot:** [`runtime-base-path`](./packages/runtime-base-path/src/index.ts), [`vite-adapter`](./packages/vite-adapter/src/index.ts), [`react-adapter`](./packages/react-adapter/src/index.ts), and [`vue-adapter`](./packages/vue-adapter/src/index.ts) resolve `/`, `/previews/pr-142/`, `/defense/`, or `file://` dynamically at boot (never frozen at compile time).
2. **Plane 2 — Multi-Cloud Hosting, Preview & Publishing:** [`deploy-cli`](./packages/deploy-cli/src/index.ts) stamps `version.json`, deploys/rolls back across GCP Firebase Hosting Spark & AWS S3/CloudFront, and runs live headless Chromium verification; [`cdk-spa-preview`](./packages/cdk-spa-preview/src/index.ts) ships AWS CDK S3 OAC + CloudFront JS 2.0 routing; [`npm-publisher`](./packages/npm-publisher/src/index.ts) publishes workspaces topologically to any registry.
3. **Plane 3 — Deterministic Governance & 5-State Delivery FSM:** [`governance`](./packages/governance/src/index.ts) enforces `RFC-001..RFC-007` (`lint`, `rfc-score`, `coverage-gate`, `render-checklist`, `check-changeset`, `ticket-delivery`, `sync-parent-issue`) behind vendor-neutral `Changeset` and `TaskTracker` ports.
4. **Plane 4 — Multi-Tool Agentic Control Plane:** [`agentic`](./packages/agentic/src/index.ts) compiles `.ai/` into byte-synced vendor adapters, computes `RFC-007` focused profiles, routes across `11` cost/freedom targets (`C0–C3`/`F0–F3`), enforces `RFC-004 Section 3.2` privacy guards, emits Turn-1 `CONTEXT_ECHO` handoffs, and pairs with `build-once-gov mcp` (`<= 600` tokens).

---

## 2. Read These 8 Load-Bearing Source Files in Order

| Step | Plane | File | What to Look For |
| :-: | :--- | :--- | :--- |
| **1** | Runtime | [`packages/runtime-base-path/src/resolveBasePath.ts`](./packages/runtime-base-path/src/resolveBasePath.ts) | Deterministic base-path precedence (`override` > global > `<meta>` > URL pattern > `'/'`) & `file://` Smart TV fallback |
| **2** | Edge IaC | [`packages/cdk-spa-preview/src/BuildOnceSpaConstruct.ts`](./packages/cdk-spa-preview/src/BuildOnceSpaConstruct.ts) | Private S3 OAC + CloudFront split cache policies (`immutable` assets vs short-cached HTML) |
| **3** | Edge Logic | [`packages/cdk-spa-preview/src/viewerRequest/handlerTemplate.ts`](./packages/cdk-spa-preview/src/viewerRequest/handlerTemplate.ts) | CloudFront JS 2.0 subpath normalization, `403`/`302` preview cookie exchange, canary routing, and `404` static-ext guard |
| **4** | Deploy CLI | [`packages/deploy-cli/src/router/index.ts`](./packages/deploy-cli/src/router/index.ts) | Middleware-DI CLI router (`stamp`, `stamp-static`, `verify`, `rollback`) and fail-closed SHA verification |
| **5** | Publishing | [`packages/npm-publisher/src/publishPlanner.ts`](./packages/npm-publisher/src/publishPlanner.ts) | Topological dependency sort + idempotent registry version checks |
| **6** | Governance | [`packages/governance/src/pr/prGate.ts`](./packages/governance/src/pr/prGate.ts) | Provider-agnostic `evaluateChangeset`, diff-size ceiling (`1,000` lines), publish safety, and checklist validation |
| **7** | Delivery FSM | [`packages/governance/src/tracker/deliveryFsm.ts`](./packages/governance/src/tracker/deliveryFsm.ts) | 5-state `QA > dev > agentic` Delivery FSM eliminating unverified "done" tickets |
| **8** | Agentic | [`packages/agentic/src/router/resolveAgentTarget.ts`](./packages/agentic/src/router/resolveAgentTarget.ts) | `C0–C3` cost & `F0–F3` freedom routing with hard `RFC-004` privacy egress filtering |

---

## 3. Subsystem Deep-Dive Map (All 9 Packages & 4 Live Demos)

| Package / Area | Entrypoint | Core Logic | Tests |
| :--- | :--- | :--- | :--- |
| **Runtime Base Path** | [`src/index.ts`](./packages/runtime-base-path/src/index.ts) | [`assetUrl.ts`](./packages/runtime-base-path/src/assetUrl.ts), [`webpackPublicPath.ts`](./packages/runtime-base-path/src/webpackPublicPath.ts) | [`__tests__/`](./packages/runtime-base-path/src/__tests__/) |
| **Vite / React / Vue Adapters** | [`vite`](./packages/vite-adapter/src/index.ts) · [`react`](./packages/react-adapter/src/index.ts) · [`vue`](./packages/vue-adapter/src/index.ts) | [`bootstrapScript.ts`](./packages/vite-adapter/src/bootstrapScript.ts), [`RuntimeBasePathProvider.tsx`](./packages/react-adapter/src/RuntimeBasePathProvider.tsx) | [`vite __tests__/`](./packages/vite-adapter/src/__tests__/) |
| **AWS CDK Preview Construct** | [`src/index.ts`](./packages/cdk-spa-preview/src/index.ts) | [`viewerRequest/`](./packages/cdk-spa-preview/src/viewerRequest/index.ts), [`examples/cdk-app/`](./examples/cdk-app/) | [`cdk __tests__/`](./packages/cdk-spa-preview/src/__tests__/) |
| **Deploy & Verify CLI** | [`src/index.ts`](./packages/deploy-cli/src/index.ts) | [`controllers/`](./packages/deploy-cli/src/controllers/index.ts), [`verify/`](./packages/deploy-cli/src/verify/index.ts) | [`deploy __tests__/`](./packages/deploy-cli/src/__tests__/) |
| **NPM Publisher** | [`src/index.ts`](./packages/npm-publisher/src/index.ts) | [`packageGraph.ts`](./packages/npm-publisher/src/packageGraph.ts), [`publishExecutor.ts`](./packages/npm-publisher/src/publishExecutor.ts) | [`publisher __tests__/`](./packages/npm-publisher/src/__tests__/) |
| **Governance & MCP** | [`src/index.ts`](./packages/governance/src/index.ts) | [`cli/`](./packages/governance/src/cli/router.ts), [`rfc/`](./packages/governance/src/rfc/index.ts), [`mcp/`](./packages/governance/src/mcp/index.ts) | [`gov __tests__/`](./packages/governance/src/__tests__/) |
| **Agentic Control Plane** | [`src/index.ts`](./packages/agentic/src/index.ts) | [`router/`](./packages/agentic/src/router/index.ts), [`handoff/`](./packages/agentic/src/handoff/index.ts), [`observability/`](./packages/agentic/src/observability/index.ts) | [`agentic __tests__/`](./packages/agentic/src/__tests__/) |
| **4 Live Demos & Edge Simulator** | [`examples/`](./examples/) · [`local-edge-server/`](./tools/local-edge-server/server.ts) | `clinical-portal` (`/`), `mission-console` (`/defense/`), `pnl-explorer` (`/finance/`), `bio-imaging` (`/bio/`) | [`tests/integration/`](./tests/integration/) |

---

## 4. Common Engineering Recipes ("Where Do I Edit?")

- **Add a `deploy-cli` subcommand:** Add a thin controller in [`packages/deploy-cli/src/controllers/`](./packages/deploy-cli/src/controllers/), register it in [`router/index.ts`](./packages/deploy-cli/src/router/index.ts), and add tests in [`cliRouter.test.ts`](./packages/deploy-cli/src/__tests__/cliRouter.test.ts).
- **Add or tighten a governance gate / MCP tool:** Edit [`packages/governance/src/pr/`](./packages/governance/src/pr/) or [`packages/governance/src/mcp/`](./packages/governance/src/mcp/), keep total MCP schema `<= 600` tokens, and verify with `npm run test:coverage:gate`.
- **Add a new AI harness target or handoff adapter:** Update [`packages/agentic/src/router/defaultTargets.ts`](./packages/agentic/src/router/defaultTargets.ts) and [`packages/agentic/src/handoff/multiToolHandoff.ts`](./packages/agentic/src/handoff/multiToolHandoff.ts), then verify `RFC-004` privacy blocks in [`packages/agentic/src/__tests__/`](./packages/agentic/src/__tests__/).
- **Test subpath routing & preview gates without cloud credentials:** Run `npm run dev:edge` and follow [**Tutorial 01 →**](./docs/tutorials/01-first-subpath-and-ai-governed-change.md).

### Retained `.js` / `.mjs` Exceptions (`RFC-001-NO-UNNECESSARY-JS-FILES`)

| Pattern | Runtime Rationale |
| :--- | :--- |
| `packages/*/bin/cli.mjs` | Thin npm `"bin"` shims delegating to compiled `dist/*.js`; avoids Node `ExperimentalWarning: Type Stripping` and works across consumers without TS stripping inside `node_modules`. |
| `eslint.config.mjs` | ESLint flat-config loader requires `jiti` to load `.ts` configs. |
| `examples/*/webpack.config.js` | Webpack CLI requires `ts-node`/`tsx` to load `.ts` configs. |
| `examples/*/dist-lib/*.js` | Compiled browser-ready ESM outputs. |
| `tools/local-edge-server/fixture/**` | Synthetic browser chunk fixtures served over HTTP by edge-simulator integration tests. |

---

## Where to Go Next

- **Status:** You have the complete 9-package file map and ordered reading spine.
- **Next Logical Steps:** [**🏛️ Deep Domain Architecture →**](./docs/explanation/architecture-and-domain-model.md) &nbsp;·&nbsp; [**🤖 AI Operator Playbook →**](./docs/how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**📚 Docs Hub (Diataxis) →**](./docs/README.md)
