<div align="center">

# Tutorial 03 — Deploy CLI, Smart TV, Adapters & Publishing Walkthrough (Demos 4–7)

**Verified CLI outputs, fail-fast sad-path catches, packaged `file://` Smart TV fallbacks, Vite/React/Vue adapters, topological npm publishing, technical FAQ, and local live runbook.**

[![Platform DEMO](https://img.shields.io/badge/Hub-DEMO.md-0ea5e9.svg)](../../DEMO.md)
[![Packages: 5](https://img.shields.io/badge/Packages-deploy--cli%20%7C%20npm--publisher%20%7C%20adapters-22c55e.svg)](#demo-4--ci-agnostic-deploy-plans-live-smoke-verification-and-quality-gates)

**Jump to:** &nbsp; [**← Tutorial 02: Edge & Canary**](./02-edge-routing-and-canary-walkthrough.md) &nbsp;·&nbsp; [**Demo 4: Deploy CLI →**](#demo-4--ci-agnostic-deploy-plans-live-smoke-verification-and-quality-gates) &nbsp;·&nbsp; [**Demo 5: Smart TV & CDK →**](#demo-5--packaged-smart-tv-file-legacy-chromium-and-cdk-assertions) &nbsp;·&nbsp; [**Demo 6: Vite/React/Vue →**](#demo-6--vite-build-once-plugin-and-react--vue-framework-adapters) &nbsp;·&nbsp; [**Demo 7: npm Publisher →**](#demo-7--injectable-registry-topological-npm-publishing-and-consumer-sync) &nbsp;·&nbsp; [**FAQ & Live Runbook →**](#technical-faq) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

---

## Demo 4 — CI-Agnostic Deploy Plans, Live Smoke Verification and Quality Gates

**Pain Points Solved:** `Problem 3` and `Problem 4` — packaging split cache headers, deployment plans, live smoke probes, and PR quality contracts into one versioned, unit-tested CLI (`@build-once-spa/deploy-cli`) callable from GitHub Actions (`workflow_call`), GitLab CI, CodeBuild, Jenkins, or a local terminal.

### Happy Paths

#### 4A. Repo PR Quality Contract Passes (`check-quality`)
Validates that `.github/PULL_REQUEST_TEMPLATE.md` contains all 6 required engineering rigor sections (`PR Checklist`, `Overview`, `Description`, `Reviewer Roles`, `Testing Instructions`, `Operational Readiness Checklist`):

```bash
node packages/deploy-cli/bin/cli.mjs check-quality --root .
```
```json
{
  "ok": true,
  "templatePath": ".github/PULL_REQUEST_TEMPLATE.md",
  "missingSections": []
}
```

#### 4B. Zero-Credential Dry-Run Deployment Plan (`plan`)
Outputs the exact split-cache AWS S3 sync/upload commands and targeted CloudFront invalidation paths without requiring AWS credentials:

```bash
node packages/deploy-cli/bin/cli.mjs plan \
  --mode preview --dist examples/react-webpack/dist \
  --bucket my-spa-bucket --pr 142 --site-url https://portal.example.com
```
```json
{
  "mode": "preview",
  "targetUrl": "https://portal.example.com/previews/pr-142/",
  "manifestUrl": "https://portal.example.com/previews/pr-142/version.json",
  "invalidationPaths": [
    "/previews/pr-142/index.html",
    "/previews/pr-142/version.json"
  ],
  "steps": [
    {
      "description": "Sync preview static assets to s3://my-spa-bucket/previews/pr-142/ (30m cache)",
      "command": "aws",
      "args": ["s3", "sync", "examples/react-webpack/dist/", "s3://my-spa-bucket/previews/pr-142/", "--delete", "--exclude", "index.html", "--exclude", "version.json", "--cache-control", "public, max-age=1800"]
    },
    {
      "description": "Upload preview index.html to s3://my-spa-bucket/previews/pr-142/index.html (60s cache)",
      "command": "aws",
      "args": ["s3", "cp", "examples/react-webpack/dist/index.html", "s3://my-spa-bucket/previews/pr-142/index.html", "--cache-control", "public, max-age=60, must-revalidate", "--content-type", "text/html; charset=utf-8"]
    },
    {
      "description": "Upload preview version.json to s3://my-spa-bucket/previews/pr-142/version.json (60s cache)",
      "command": "aws",
      "args": ["s3", "cp", "examples/react-webpack/dist/version.json", "s3://my-spa-bucket/previews/pr-142/version.json", "--cache-control", "public, max-age=60, must-revalidate", "--content-type", "application/json; charset=utf-8"]
    }
  ]
}
```

#### 4C. Automated Post-Deploy Live Smoke Verification Passes (`verify` + Optional `--browser`)
Verifies bare-prefix `302` normalization, `version.json` commit SHA match, deep-link HTML rewrite headers, and (when `--browser` is passed) headless Chromium checks asserting **0 console errors, 0 uncaught exceptions, 0 HTTP >=400 responses, and expected rendered DOM output** (using Playwright if installed, or system Chrome/Chromium via CDP with zero npm dependencies):

```json
{
  "ok": true,
  "targetUrl": "http://127.0.0.1:51116/previews/pr-142/",
  "manifest": {
    "releaseId": "v2.4.0-stable",
    "commitSha": "1111aaaa2222bbbb",
    "ref": "main",
    "builtAt": "2026-01-01T00:00:00.000Z"
  },
  "checks": [
    {
      "name": "bare-subpath-redirect",
      "ok": true,
      "detail": "302 -> /previews/pr-142/"
    },
    {
      "name": "version-manifest",
      "ok": true,
      "detail": "Valid manifest (v2.4.0-stable @ 1111aaaa)"
    },
    {
      "name": "deep-link-html-rewrite",
      "ok": true,
      "detail": "200 text/html with Cache-Control: public, max-age=60, must-revalidate"
    }
  ]
}
```

### Sad Paths (Automated Fail-Fast Catches)

#### 4D. `deploy-cli verify` Catches SHA Drift / Stale Rollout (`ok: false`)
If CloudFront still serves a stale `version.json` or an unintended release SHA, `verify` fails the pipeline immediately with a precise diagnostic instead of letting a bad deploy go unnoticed:

```json
{
  "ok": false,
  "targetUrl": "http://127.0.0.1:51191/previews/pr-142/",
  "manifest": {
    "releaseId": "v2.4.0-stable",
    "commitSha": "1111aaaa2222bbbb",
    "ref": "main",
    "builtAt": "2026-01-01T00:00:00.000Z"
  },
  "checks": [
    {
      "name": "preview-token-bootstrap",
      "ok": true,
      "detail": "302 -> /previews/pr-142/ with session cookie set and token stripped"
    },
    {
      "name": "bare-subpath-redirect",
      "ok": true,
      "detail": "302 -> /previews/pr-142/"
    },
    {
      "name": "version-manifest",
      "ok": false,
      "detail": "SHA mismatch: expected prefix \"deadbeef\", got \"1111aaaa2222bbbb\""
    },
    {
      "name": "deep-link-html-rewrite",
      "ok": true,
      "detail": "200 text/html with Cache-Control: public, max-age=60, must-revalidate"
    }
  ]
}
```

#### 4E. `deploy-cli check-quality` Blocks Weakened or Missing PR Templates (`ok: false`)
When a consuming repository strips out required testing or operational readiness sections (e.g., `## Overview\nQuick fix`), CI blocks the PR and reports every missing section:

```json
{
  "ok": false,
  "missingSections": [
    "PR Checklist",
    "Description",
    "Reviewer Roles",
    "Testing Instructions",
    "Operational Readiness Checklist"
  ]
}
```

#### 4F. CDK Stack Configuration Rejects Incomplete Custom Domain Inputs
Passing `domainName` without the matching `hostedZoneId` and `zoneName` fails fast at synth time before any CloudFormation stack change is attempted:

```text
Error: Custom domain requires domainName, hostedZoneId, and zoneName together.
```

---

## Demo 5 — Packaged Smart TV (`file://`), Legacy Chromium and CDK Assertions

**Pain Points Solved:** `Problem 1` (packaged `.wgt`/`.ipk` filesystem crashes & legacy Chromium 53–70 boot crashes) and `Problem 2` (silent CloudFormation security regressions).

### Happy Paths
- **Packaged Smart TV Fallback (`isPackagedAppRuntime`):** Under `file:///opt/usr/home/owner/apps_rw/com.example.tv/index.html` (or `app:`, `widget:`, `capacitor:`), `setWebpackPublicPath()` automatically returns `'./'`, `resolveStaticAssetUrl('/images/logo.svg?v=3')` resolves to `'./images/logo.svg?v=3'`, and `resolveAppRedirectUrl('/watch/123?t=45')` switches to hash navigation (`'#/watch/123?t=45'`).
- **Legacy TV Engine Support (`@build-once-spa/runtime-base-path/legacy`):** Compiles a dedicated ES2017 output (`dist-legacy/`) using `getSafeRuntimeGlobal()` so Chromium 53–70 TV WebViews boot cleanly without assuming `globalThis`.
- **AWS CDK CloudFormation Assertions (`npm run test:cdk`):** Synthesizes `SpaPlatformStack` and asserts `BlockPublicAccess: BLOCK_ALL`, S3 versioning, 14-day `previews/` lifecycle expiration, CloudFront OAC + TLS 1.2+, and Canary cache-key variance.

### Sad Paths Prevented Automatically by CI (`.github/workflows/build-once-delivery.yml`)
- **TV OS Filesystem Breakage:** Root-relative `/assets/chunk.js` requests under `file://` resolve against the TV's root filesystem and blank-screen the app; unit tests enforce the `./` fallback.
- **Legacy WebView Boot Crash:** Direct references to `globalThis` throw `ReferenceError` on Chromium 53–70 before React, Vue, or telemetry can mount; `tsconfig.legacy.json` + `getSafeRuntimeGlobal()` prevent regressions.
- **Infrastructure Security Drift:** Accidentally removing S3 `BLOCK_ALL`, preview lifecycle cleanup, or Canary cache-key variance fails `npm run test:cdk` before deployment.

---

## Demo 6 — Vite Build-Once Plugin and React / Vue Framework Adapters

**Packages:** [`@build-once-spa/vite`](../../packages/vite-adapter/DEMO.md) · [`@build-once-spa/react`](../../packages/react-adapter/DEMO.md) · [`@build-once-spa/vue`](../../packages/vue-adapter/DEMO.md)
**Pain Points Solved:** `Problem 1` (compile-time `base` lock-in in Vite, React/Vue Router `basename`, unbundled `public/` assets on subpaths, and `file://` relative asset fallback).

### Happy Paths
- **Vite `experimental.renderBuiltUrl` + Synchronous `<head>` Bootstrap (`@build-once-spa/vite`):** `buildOnceSpaVitePlugin()` configures `base: './'`, rewrites dynamic JS chunks to call `window.__BUILD_ONCE_RESOLVE_ASSET__(filename)` while keeping CSS/HTML/SSR relative, and injects `<base href="<resolvedBasePath>/">` only on hosted HTTP/HTTPS mounts (automatically skipped on `file://` TV apps).
- **React 18+ Context & Router (`@build-once-spa/react`):** `getReactRouterBasename()` returns `""` on `/` and `"/previews/pr-142"` on PR previews; `<StaticImg src="/images/logo.svg" />` automatically prefixes local assets while leaving `https://` and `data:` untouched.
- **Vue 3 Plugin & Composable (`@build-once-spa/vue`):** `getVueRouterBase()` feeds `createWebHistory(...)`; `createRuntimeBasePathPlugin()` injects `$assetUrl`, `$basePath`, and `useRuntimeBasePath()`.

### Sad Paths and Guardrails
- **Code-Injection Guard (`@build-once-spa/vite`):** Passing an unsafe `resolverGlobalName` (e.g. `foo;alert(1)`) throws immediately before any HTML or JS is emitted.
- **Zero-Crash Test Fallback (`@build-once-spa/react`, `@build-once-spa/vue`):** Calling `useRuntimeBasePath()` outside a provider/plugin falls back cleanly to a live snapshot, and already-prefixed paths never double-prefix.

---

## Demo 7 — Injectable-Registry Topological npm Publishing and Consumer Sync

**Package:** [`@build-once-spa/npm-publisher`](../../packages/npm-publisher/DEMO.md)
**Pain Points Solved:** `Problem 5` (hardcoded npm registries, secret leaks in `.npmrc`, out-of-order multi-package publishing, non-idempotent CI retries, and consumer repo drift).

### Happy Paths

#### 7A. Secret-Free Scoped `.npmrc` (`render-npmrc`)

```bash
node packages/npm-publisher/bin/cli.mjs render-npmrc \
  --registry https://npm.pkg.github.com/ --scope @openclient --auth-token-env GITHUB_TOKEN
```

```ini
@openclient:registry=https://npm.pkg.github.com/
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
always-auth=true
```

#### 7B. Topological Multi-Package Publish Plan (`plan`)

Running `build-once-spa-publish plan --packages-dir packages --scope @build-once-spa --skip-registry-check` discovers workspace packages, validates semver/license/built `dist/` entries, and orders `@build-once-spa/runtime-base-path` strictly ahead of its dependents (`@build-once-spa/react`, `@build-once-spa/vite`, `@build-once-spa/vue`):

```json
{
  "ok": true,
  "counts": { "total": 7, "publish": 7, "skipExisting": 0, "invalid": 0 },
  "entries": [
    { "name": "@build-once-spa/cdk-spa-preview", "action": "publish", "internalDependencies": [] },
    { "name": "@build-once-spa/deploy-cli", "action": "publish", "internalDependencies": [] },
    { "name": "@build-once-spa/npm-publisher", "action": "publish", "internalDependencies": [] },
    { "name": "@build-once-spa/runtime-base-path", "action": "publish", "internalDependencies": [] },
    { "name": "@build-once-spa/react", "action": "publish", "internalDependencies": ["@build-once-spa/runtime-base-path"] },
    { "name": "@build-once-spa/vite", "action": "publish", "internalDependencies": ["@build-once-spa/runtime-base-path"] },
    { "name": "@build-once-spa/vue", "action": "publish", "internalDependencies": ["@build-once-spa/runtime-base-path"] }
  ]
}
```

### Sad Paths and Guardrails
- **Circular Dependencies:** `topologicalSortPackages()` throws `Circular dependency detected among packages: ...` before touching the registry.
- **Unbuilt Packages & Bad Protocols:** Missing `dist/index.js` marks an entry `action: "invalid"` (`ok: false`); non-HTTP(S) registry URLs throw `TypeError: Unsupported npm registry protocol`.
- **Missing Consumer Versions:** `syncConsumerPackageDependencies({ verifyOnRegistry: true })` returns `ok: false` with the exact `missingOnRegistry` package versions before a consumer app upgrades.

---

## Technical FAQ

<details>
<summary><b>Architecture & Trade-Off Q&A (Click to expand)</b></summary>

| Question | Concise Answer |
| :--- | :--- |
| **Why not just use Webpack `publicPath: 'auto'` or relative `./` paths?** | Relative `./` paths break on hard-refreshed nested routes like `/previews/pr-142/items/99` because the browser resolves `./assets/chunk.js` relative to `/previews/pr-142/items/` (`404`). And `publicPath: 'auto'` does not provide React/Vue Router `basename`, does not fix unbundled `public/` assets or full-page redirects, and breaks on older Smart TV WebViews with incomplete `document.currentScript` support. |
| **Why CloudFront Functions instead of Lambda@Edge?** | Viewer-request URI rewrites, bare-prefix `302`s, token cookie bootstrapping, and FNV-1a canary hashing require zero network I/O and execute on every HTML/route hit. CloudFront Functions (JS 2.0) run in sub-millisecond time at every edge POP with zero cold starts at roughly 1/6th the cost of Lambda@Edge. |
| **How are stale `index.html` / deleted-chunk outages prevented during rollouts?** | Hashed assets receive 1-year `immutable` caching while `index.html` and `version.json` receive short `60–300s, must-revalidate` TTLs + targeted CloudFront invalidations, and S3 versioning + immutable `/releases/<tag>/` prefixes keep prior chunks live during propagation windows and make rollbacks instant without rebuilding. |
| **How does one codebase run both on CloudFront HTTPS and inside packaged Tizen `.wgt` / WebOS `.ipk` containers?** | `isPackagedAppRuntime()` detects `file:`, `app:`, `widget:`, and `capacitor:` protocols at boot, switching `publicPath` and `resolveStaticAssetUrl()` to relative `./` paths and redirects to hash routes (`#/route`), while `@build-once-spa/runtime-base-path/legacy` provides an ES2017 bundle without `globalThis` for Chromium 53–70 TVs. |
| **Why build this on AWS CDK instead of using Vercel or Netlify?** | Managed frontend PaaS platforms work well when allowed, but Smart TV streaming teams and regulated clinical/enterprise portals frequently cannot route traffic or pre-release builds through third-party edges due to enterprise CDN/WAF contracts, studio DRM/HIPAA data residency, and legacy TV TLS profiles. This construct delivers the same per-PR preview and immutable rollback workflow natively inside the organization's AWS account. |

</details>

---

## Optional Live Runbook (Interactive Local Execution)

<details>
<summary><b>Copy-paste commands to execute every happy & sad path locally with zero AWS credentials</b></summary>

```bash
# 1. Start the local CloudFront JS 2.0 + S3 edge simulator with preview gating & canary enabled
node tools/local-edge-server/server.ts \
  --preview-token qa-secret \
  --canary-path /releases/v2.5.0-rc1 \
  --canary-pct 50
```

In a second terminal, run the happy and sad HTTP probes and `@build-once-spa/npm-publisher` plan:

```bash
# Happy paths
curl -I "http://127.0.0.1:4173/"                                                   # 200 root HTML (max-age=300)
curl -I "http://127.0.0.1:4173/previews/pr-142/items/99?preview_token=qa-secret"   # 302 + Set-Cookie (token stripped)
curl -s "http://127.0.0.1:4173/version.json?release=canary"                        # Canary manifest (v2.5.0-rc1)
curl -s "http://127.0.0.1:4173/version.json?release=stable"                        # Stable manifest (v2.4.0-stable)
node packages/npm-publisher/bin/cli.mjs plan --packages-dir packages --scope @build-once-spa --skip-registry-check

# Executable RFC compliance scoring (v2.49: 98 rules / 43 static mechanical)
node packages/deploy-cli/bin/cli.mjs rfc-score --root . --all --format markdown

# Sad paths & guardrails
curl -i "http://127.0.0.1:4173/previews/pr-142/"                                   # 403 no-store (unauthenticated)
curl -i "http://127.0.0.1:4173/previews/pr-142/?preview_token=wrong-token"         # 403 no-store (invalid token)
curl -i "http://127.0.0.1:4173/assets/does-not-exist.js"                           # 404 plain text (never index.html)
```

And run the complete automated verification suite:

```bash
npm run quality:check && npm run release:check && npm test && npm run test:cdk
```

</details>

---

## Where to Go Next

- **Status:** Tutorial 3 of 3 complete — you now have all 7 package walkthroughs, FAQ, and local runbook commands.
- **Next Logical Steps:** [**← Tutorial 02: Edge & Canary**](./02-edge-routing-and-canary-walkthrough.md) &nbsp;·&nbsp; [**🏠 Back to Visual Demo Hub →**](../../DEMO.md) &nbsp;·&nbsp; [**🤝 Contributing & Publishing →**](../../CONTRIBUTING.md)
