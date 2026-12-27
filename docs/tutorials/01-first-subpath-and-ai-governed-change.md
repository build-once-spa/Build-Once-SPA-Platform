<div align="center">

# Tutorial 01 — First Subpath Boot & AI-Governed Change

**A 15-minute hands-on laptop lab with zero cloud credentials: boot one SPA artifact under two subpaths, inspect edge gating, and verify a change through the multi-tool AI control plane.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Time: 15 min](https://img.shields.io/badge/Lab%20Time-15%20min-0ea5e9.svg)](#step-1--build-once-and-boot-the-local-edge-simulator)
[![Credentials: Zero](https://img.shields.io/badge/Cloud%20Credentials-None%20Required-22c55e.svg)](#prerequisites)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**Step 1: Edge Boot →**](#step-1--build-once-and-boot-the-local-edge-simulator) &nbsp;·&nbsp; [**Step 2: Stamp & Verify →**](#step-2--stamp-and-verify-build-provenance) &nbsp;·&nbsp; [**Step 3: AI Route & Gates →**](#step-3--route-and-verify-through-the-ai-control-plane) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **What You Will Learn:** By running every command yourself, you will *see* how runtime base-path discovery, split edge caching, `version.json` SHA provenance, and `--compact` governance gates actually behave underneath the CLI abstractions.

---

## Prerequisites

- **Node.js `>= 22.18.0`** (runs `.ts` scripts natively via type-stripping).
- Cloned `build-once-spa-platform` with dependencies installed once:

```bash
npm ci
```

---

## Step 1 — Build Once and Boot the Local Edge Simulator

Compile all 9 packages and example SPAs **once**, then start the zero-dependency CloudFront JS 2.0 + S3 edge simulator with a preview token enabled:

```bash
npm run build
node tools/local-edge-server/server.ts --preview-token qa-secret --canary-pct 50
```

Leave that terminal running and open a second terminal to probe the exact same compiled bundle mounted at two different paths:

```bash
# 1. Production root mount returns 200 HTML + short-cache headers
curl -i "http://127.0.0.1:4173/" | head -n 12

# 2. Unauthenticated PR preview returns 403 no-store (zero preview leakage)
curl -i "http://127.0.0.1:4173/previews/pr-142/" | head -n 10

# 3. Query-token bootstrap returns 302 + HttpOnly cookie and strips the token from the URL
curl -i "http://127.0.0.1:4173/previews/pr-142?preview_token=qa-secret" | head -n 12
```

**What to observe:** The exact same JavaScript bundle serves both `/` and `/previews/pr-142/items/99`. Open [Local Root Mount (127.0.0.1:4173)](http://127.0.0.1:4173/) in Chrome DevTools and inspect `window.__BUILD_ONCE_BASE_PATH__`—it resolves dynamically at boot rather than being frozen at compile time.

---

## Step 2 — Stamp and Verify Build Provenance

Every deployed SPA carries a machine-readable `version.json` manifest proving which Git commit is live. Stamp a local example `dist/` directory and inspect the output:

```bash
node packages/deploy-cli/bin/cli.mjs stamp \
  --dist examples/clinical-portal/dist \
  --sha "$(git rev-parse HEAD)" \
  --ref "$(git rev-parse --abbrev-ref HEAD)"

cat examples/clinical-portal/dist/version.json
```

Now run the live HTTP verifier against your running local edge simulator (`Ctrl+C` the simulator after this passes):

```bash
node packages/deploy-cli/bin/cli.mjs verify \
  --url "http://127.0.0.1:4173/" \
  --platform cloudfront
```

**Why this matters:** Post-deploy verification proves the live origin actually serves the expected commit SHA and deep-link rewrites before any ticket can transition to `delivery:live-verified`.

---

## Step 3 — Route and Verify Through the AI Control Plane

Before invoking any AI coding tool, ask `@build-once-spa/agentic` which cost/privacy tier fits your task, inspect the `<= 600`-token MCP tool floor, and run the `--compact` local governance loop:

```bash
# 1. Pick the lowest-burn compliant harness for public OSS vs private work
node packages/agentic/bin/cli.mjs route --role mechanical --data public-oss --compact
node packages/agentic/bin/cli.mjs route --role mechanical --data private-repo --compact

# 2. Generate a privacy-checked handoff packet with a 12-char Turn-1 CONTEXT_ECHO digest
node packages/agentic/bin/cli.mjs handoff \
  --to opencode \
  --task-class docs-only \
  --data public-oss \
  --compact

# 3. Inspect the <= 600-token stdio MCP tool schema without launching a server
node packages/governance/bin/cli.mjs mcp \
  --task-class code-and-unit-test \
  --describe \
  --compact

# 4. Run token-lean deterministic verification (1 line on pass, delta-only on fail)
node packages/governance/bin/cli.mjs lint --root . --compact
node packages/governance/bin/cli.mjs check-quality --root . --compact
node packages/governance/bin/cli.mjs render-checklist --root . --base origin/main --format markdown
```

**Verification checkpoint:** Confirm every command above exits `0` (`PASS lint: 0 violations`, `PASS check-quality`, `<=600=true`). Failing `--compact` commands return exit status `1` so shell chains fail fast.

---

## Where to Go Next

- **Status:** Tutorial 1 of 1 complete — you have booted a subpath edge mount, verified `version.json` provenance, and executed the multi-tool AI routing and governance loop locally.
- **Next Logical Steps:** [**🤖 Daily AI Operator Playbook →**](../how-to/ai-assisted-development.md) &nbsp;·&nbsp; [**🏛️ Architecture & Domain Model →**](../explanation/architecture-and-domain-model.md) &nbsp;·&nbsp; [**← Back to Docs Hub**](../README.md)
