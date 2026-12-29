<div align="center">

# `@build-once-spa/deploy-cli`

**CI-agnostic `build-once-spa` CLI & dependency-injectable TypeScript library for `version.json` stamping, multi-platform static host stamping, split-cache S3/CloudFront plans, live HTTP + headless Chromium smoke verification, and unified governance commands.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-339933.svg?logo=node.js&logoColor=white)](../../.nvmrc)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**CLI Commands & Exit Codes →**](#cli-commands-flags-env-vars--exit-codes) · [**Full Data Contracts →**](#configuration--data-contracts) · [**Static Host Adapters →**](#static-host-adapter-contract-stamp-static) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md) · [**Platform Root ↗**](../../README.md)

</div>

> [!NOTE]
> Runs on Node.js `>= 22.18.0`. Optional AWS CLI is required only for live `deploy` execution (not `plan` or `--dry-run`); optional `playwright`/`playwright-core` or local Chrome/Chromium (`CHROME_PATH`) enables `--browser` headless smoke checks.

---

## Problem Solved

1. **Vendor-Locked CI YAML Logic:** Embedding S3 cache headers, CloudFront invalidations, static-host fallback files, and smoke checks inside CI YAML makes pipelines untestable locally and non-portable across GitHub Actions, GitLab CI, and AWS CodeBuild.
2. **Stale Entrypoints & Broken Chunk Caches:** A single `aws s3 sync` without split `Cache-Control` headers either caches `index.html` for a year (causing chunk 404s) or disables immutable caching on content-hashed bundles.
3. **Unverified Deployments ("Green CI, Broken Preview"):** Uploading to S3 does not prove `version.json` SHA parity, bare subpath `302` redirects, deep-link `200 text/html` rewrites, or zero console/network errors in a real Chromium browser.
4. **Multi-Platform Static Host Boilerplate:** Deploying the same built `dist/` bundle to GitHub Pages (`404.html` + `.nojekyll`), Cloudflare Pages / Netlify (`_redirects`), or S3/CloudFront requires deterministic post-build stamping without rebuilding JS/CSS.

---

## Quickstart

```bash
npm install --save-dev @build-once-spa/deploy-cli
npx build-once-spa --help
```

```bash
# 1. Stamp dist/version.json provenance manifest
npx build-once-spa stamp --dist dist --sha "$(git rev-parse HEAD)" --ref main --release-id v2.4.0 --app-name my-portal

# 2. Stamp dist/ for GitHub Pages, Cloudflare Pages, Netlify, or S3/CloudFront (0 JS rebuilds)
npx build-once-spa stamp-static --dist dist --platform github-pages --base-path /my-repo

# 3. Preview or execute split-cache S3 + CloudFront deploy plan
npx build-once-spa plan --mode preview --dist dist --bucket my-spa-bucket --distribution-id E1234567890ABC --pr 142 --site-url https://portal.example.com

# 4. Verify live HTTP + headless Chromium boot (CloudFront or GitHub Pages with propagation retries)
npx build-once-spa verify --url https://portal.example.com/previews/pr-142/ --expected-sha 1111aaaa --deep-link items/99 --browser
npx build-once-spa verify --url https://org.github.io/my-repo/ --platform github-pages --expected-sha 1111aaaa --retry-attempts 12 --retry-delay-ms 5000 --browser --expect-selector '[role="tablist"]'
```

---

## CLI Commands, Flags, Env Vars & Exit Codes

Binary: `build-once-spa <command> [flags]`. Flags follow `--key value` (string) or `--flag` (boolean `true`). Process exits `0` when `response.ok === true` (`statusCode` `200` or `201`), and `1` on `400` (missing/invalid flag or validation error), `404` (unknown command), or `422` (verification/quality/lint/coverage/RFC gate failure).

| Command | Required Flags | Optional Flags & Defaults | Success / Failure Envelope Codes |
| :--- | :--- | :--- | :--- |
| `stamp` | `--dist <dir>`, `--sha <sha>` *(>= 7 chars)*, `--ref <ref>` | `--release-id <id>` *(default `sha-<sha.slice(0,8)>`)*, `--app-name <name>` | `201` / `400` |
| `stamp-static` | `--dist <dir>` | `--platform <github-pages\|cloudflare-pages\|netlify\|s3-cloudfront>` *(default `s3-cloudfront`)*, `--base-path <path>` *(default `/`)*, `--index-file <file>` *(default `index.html`)* | `200` / `400` |
| `plan` | `--mode <preview\|release>`, `--dist <dir>`, `--bucket <name>` | `--pr <int>` *(required when `mode=preview`)*, `--release-id <id>` *(required when `mode=release`)*, `--distribution-id <id>`, `--site-url <url>`, `--preview-prefix <seg>` *(default `previews`)*, `--release-prefix <seg>` *(default `releases`)* | `200` / `400` |
| `deploy` | Same as `plan` | Same as `plan`, plus `--dry-run` *(skips AWS CLI execution)* | `200` / `400` *(throws on AWS CLI non-zero exit → exit `1`)* |
| `verify` | `--url <url>` | `--platform <cloudfront\|github-pages\|cloudflare-pages\|netlify>` *(default `cloudfront`)*, `--expected-sha <sha>`, `--deep-link <path>` *(default `items/99`)*, `--preview-token <tok>`, `--retry-attempts <1-20>` *(default `1`)*, `--retry-delay-ms <ms>` *(default `5000`)*, `--browser` *(boolean)*, `--browser-engine <auto\|playwright\|chrome>` *(default `auto`)*, `--expect-selector <css>`, `--expect-text <str>`, `--ignore-url-pattern <csv>` | `200` / `400` / `422` |
| `pr-comment` | `--preview-url <url>`, `--manifest-url <url>`, `--sha <sha>` | `--retention-days <n>` *(default `14`)*, `--verified` *(boolean)* | `200` (raw Markdown) / `400` |
| `rollback` | `--target-sha <sha>` or `--target-release <id>` or `--auto-last-verified --repo <o/r>` | `--provider <aws-s3-cloudfront\|gcp-firebase-hosting>`, `--project <id>`, `--site <id>`, `--execute-rest`, `--verify-url <origin>` *(post-rollback SHA probe, `422` fail-closed)*, `--open-revert-pr`, `--failed-sha <sha>`, `--dry-run` | `200` / `400` / `404` / `409` (`AGENTIC_KILL_SWITCH=1`) / `422` |
| `check-quality` | *(none)* | `--root <dir>` *(default `process.cwd()`)* | `200` / `422` |
| `lint` | *(none)* | `--root <dir>`, `--no-frameworks` *(boolean)* | `200` / `422` |
| `coverage-gate` | `--tests <csv>` | `--root <dir>`, `--min-lines <n>` *(`80`)*, `--min-branches <n>` *(`75`)*, `--min-funcs <n>` *(`80`)*, `--include <csv>`, `--exclude <csv>` *(`**/__tests__/**`)* | `200` / `400` / `422` |
| `rfc-score` | *(none)* | `--root <dir>`, `--rfc-source <path\|url>`, `--rfc-repo <owner/repo>`, `--ref <tag>`, `--manifest-path <path>`, `--base <gitRef>`, `--all`, `--fail-under <n>`, `--warn-under <n>`, `--warn-only`, `--allow-floating-ref`, `--strict-remote`, `--ai-advisory`, `--ai-endpoint <url>`, `--ai-model <id>`, `--format <json\|markdown>` *(`json`)*, `--markdown-out <file>`, `--sarif-out <file>` | `200` / `400` / `422` |
| `release-channels` | `--config <path>` *(or `--file <path>`)* | `--channel <name>` *(defaults to all configured channels)*, `--env <name>` *(default `default`)*, `--lockfile <path>` *(default `package-lock.json`)*, `--lockfile-fingerprint <sha256>`, `--out-dir <dir>` *(default `dist/release-channels`)*, `--dry-run`, `--json` | `200` / `400` |
| `check-pr`, `sync-parent-issue`, `audit-ticket-drift`, `ticket-delivery` | Delegated directly to [`@build-once-spa/governance`](../governance/README.md#cli-commands-flags--env-vars) | See `@build-once-spa/governance` CLI Reference for full flags, 5-state delivery FSM transitions, & auth env precedence (`GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`, `SYNC_TOKEN`, `GITHUB_TOKEN`). | `200` / `400` / `422` |
| `help` / `--help` | *(none)* | *(none)* | `200` (raw usage text); unknown command → `404` |

### Environment Variables

| Env Var | Used By | Precedence / Behavior |
| :--- | :--- | :--- |
| `CHROME_PATH` | `findSystemChromeExecutable()` / `verify --browser` | Checked before OS standard Chrome/Chromium paths (`/Applications/Google Chrome.app/...`, `/usr/bin/google-chrome`, `/usr/bin/chromium`, etc.). |
| `GOV_APP_ID`, `GOV_APP_PRIVATE_KEY`, `SYNC_TOKEN`, `GITHUB_TOKEN`, `PR_*` | Delegated governance commands (`check-pr`, `sync-parent-issue`, `audit-ticket-drift`) | Handled by `@build-once-spa/governance` (`--token` → GitHub App → `SYNC_TOKEN` → `GITHUB_TOKEN`). |
| `AGENTIC_KILL_SWITCH` | `rollback` & auto-revert PR creation | When set to `1`/`true`/`on`, halts non-`--dry-run` remote rollback/revert mutations with `409 Kill Switch Active`. |

---

## Configuration & Data Contracts

All interfaces are exported from `@build-once-spa/deploy-cli` (`src/index.ts`).

### `CreateManifestInput` → `VersionManifest` (`src/manifest.ts`)

| Field | Type | Required | Default | Validation |
| :--- | :--- | :--- | :--- | :--- |
| `commitSha` | `string` | Yes | — | Trimmed length must be `>= 7` characters (throws `Error` otherwise). |
| `ref` | `string` | Yes | — | Must be non-empty after trim (throws `Error` otherwise). |
| `releaseId` | `string \| undefined` | No | `` `sha-${commitSha.slice(0, 8)}` `` | Trimmed; falls back to short SHA if blank. |
| `appName` | `string \| undefined` | No | Omitted | Included only when non-empty after trim. |
| `builtAt` | `string \| undefined` | No | `new Date().toISOString()` | ISO-8601 timestamp string. |

### `DeployPlanOptions` (`src/deployPlan.ts`)

| Field | Type | Required | Default | Split-Cache & Invalidation Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `mode` | `'preview' \| 'release'` | Yes | — | `'preview'` syncs `s3://<bucket>/<previewPrefix>/pr-<prNumber>/` with `--delete` (`max-age=1800` assets; `max-age=60, must-revalidate` for `index.html` & `version.json`). `'release'` publishes immutable `s3://<bucket>/<releasePrefix>/<releaseId>/` AND additive-promotes to `s3://<bucket>/` (`max-age=31536000, immutable` assets; `max-age=300, must-revalidate` entrypoints). |
| `distDir` | `string` | Yes | — | Trailing slashes stripped. |
| `bucketName` | `string` | Yes | — | Non-empty S3 bucket name (throws `Error` if blank). |
| `prNumber` | `number \| undefined` | When `mode === 'preview'` | — | Must be positive integer (`> 0`); throws `Error` otherwise. |
| `releaseId` | `string \| undefined` | When `mode === 'release'` | — | Non-empty string; throws `Error` otherwise. |
| `distributionId` | `string \| undefined` | No | `undefined` | When set, appends `aws cloudfront create-invalidation` for `invalidationPaths` (`/<prefix>/index.html`, `/<prefix>/version.json` in preview; `/index.html`, `/version.json` in release). |
| `siteUrl` | `string \| undefined` | No | `undefined` | Used to compute `targetUrl` and `manifestUrl` in the returned `DeployPlan`. |
| `previewPrefix` / `releasePrefix` | `string \| undefined` | No | `'previews'` / `'releases'` | Leading/trailing slashes stripped. |

### `VerifyDeploymentOptions` (`src/verifyDeployment.ts`)

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `url` | `string` | Yes | — | Deployed base URL (trailing `/` normalized). |
| `platform` | `'cloudfront' \| 'github-pages' \| 'cloudflare-pages' \| 'netlify' \| undefined` | No | `'cloudfront'` | Hosting profile governing HTTP redirect, deep-link fallback, and browser-smoke URL semantics. On `'github-pages'`, accepts `301`/`302` full-URL bare-subpath redirects, accepts `200` or `404` `text/html` HTML-document deep-link fallbacks (`404.html`), and runs browser smoke against the `200` root `targetUrl`. |
| `expectedSha` | `string \| undefined` | No | `undefined` | Asserted against `version.json` `commitSha` prefix/equality. |
| `deepLinkPath` | `string \| undefined` | No | `'items/99'` | Deep-link route probed for SPA HTML rewrite/fallback. |
| `previewToken` | `string \| undefined` | No | `undefined` | Probes `?preview_token` `302` cookie bootstrap and forwards cookie/token to subsequent checks and browser smoke. |
| `checkBareRedirect` | `boolean \| undefined` | No | `true` for subpath mounts, `false` for `/` | Asserts bare subpath (without trailing `/`) redirects to trailing `/`. |
| `retryAttempts` | `number \| undefined` | No | `1` *(clamped `1..20`)* | Maximum `version.json` manifest polling attempts to absorb post-deploy CDN edge propagation lag (GitHub Pages / CloudFront). |
| `retryDelayMs` | `number \| undefined` | No | `5000` *(integer `>= 0`)* | Delay in milliseconds between `version.json` retry attempts when `retryAttempts > 1`. |
| `browserSmoke` | `boolean \| Omit<BrowserSmokeOptions, 'url'> \| undefined` | No | `undefined` | Runs headless Chromium smoke against `targetUrl` (`platform === 'github-pages'`) or `deepUrl` (all other platforms) when truthy. |

### `BrowserSmokeOptions` (`src/browser/types.ts`)

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `url` | `string` | Yes | — | Target URL to boot in headless Chromium. |
| `previewToken` | `string \| undefined` | No | `undefined` | Appended as `?preview_token=...` if not already present in `url`. |
| `expectSelector` | `string \| undefined` | No | `undefined` | CSS selector asserted to match in rendered DOM. |
| `expectText` | `string \| undefined` | No | `undefined` | Substring asserted inside rendered `document.body.innerText`. |
| `engine` | `'auto' \| 'playwright' \| 'chrome' \| undefined` | No | `'auto'` | `'auto'` tries Playwright (`playwright` / `playwright-core`) first, then system Chrome/Chromium over CDP. |
| `timeoutMs` | `number \| undefined` | No | `15000` | Max navigation + browser launch timeout in ms. |
| `settleMs` | `number \| undefined` | No | `500` | Post-load settle delay in ms for async SPA chunks to render. |
| `ignoreFavicon404` | `boolean \| undefined` | No | `true` | Ignores automatic browser `/favicon.ico` HTTP 404 responses. |
| `ignoreUrlPatterns` | `ReadonlyArray<string> \| undefined` | No | `undefined` | Optional URL substrings excluded from HTTP `>= 400` network failure checks (CLI `--ignore-url-pattern <csv>`). Useful for intentional negative-contrast educational probes while keeping all other asset responses strictly `0` failures. |
| `runner` | `BrowserSmokeRunner \| undefined` | No | Built-in engine | Injectable runner for deterministic unit tests. |

Emits 4 named checks (`browser-console-errors`, `browser-page-errors`, `browser-network-errors`, `browser-dom-render`), or `browser-engine` (`ok: false`) if no Playwright or system Chrome binary is available.

---

## Static Host Adapter Contract (`stamp-static`)

`stampStaticHost(options: StampStaticHostOptions)` injects/updates `<meta name="app-base-path" content="<basePath>" />` inside `indexFile` (default `'index.html'`) and invokes the target `StaticHostPlatformAdapter` (`src/staticHostStamp.ts`):

| Built-In `platform` ID | Default | Files Written in `distDir` |
| :--- | :--- | :--- |
| `'s3-cloudfront'` | Yes | `['index.html']` *(SPA fallback handled by CloudFront Function)* |
| `'github-pages'` | No | `['index.html', '404.html', '.nojekyll']` |
| `'cloudflare-pages'` | No | `['index.html', '_redirects']` (`/* <basePath>/index.html 200`) |
| `'netlify'` | No | `['index.html', '_redirects']` (`/* <basePath>/index.html 200`) |

Pass a custom `adapter` (highest precedence over `platform`) implementing:

```ts
export interface StaticHostPlatformAdapter {
  readonly id: string;
  apply(ctx: StaticHostStampContext): Promise<readonly string[]>;
}
```

Throws `TypeError` on empty `distDir` and `Error` on unsupported `platform` when no custom `adapter` is provided.

---

## Release-Channel Configuration Overlays (`release-channels`)

`releaseChannels.ts` (`src/releaseChannels.ts`) resolves schema-validated `base -> channel -> env` configuration overlays (`schemaVersion: '1.0'`), computes a deterministic SHA-256 lockfile fingerprint, and emits deterministically key-ordered per-channel manifest files (`channel.<name>.manifest.json`).

- **Precedence:** `base` (lowest) → `channels.<channel>` → `environments.<env>` (highest).
- **Fail-Closed Validation:** Rejects unsupported `schemaVersion`, unknown top-level or undeclared overlay keys (`UNKNOWN_KEY`), disallowed channels (`INVALID_CHANNEL`), invalid environment slugs (`INVALID_ENV`), missing/empty lockfiles (`LOCKFILE_ERROR`), and secret-bearing keys/values (`SECRET_LEAK`).
- **Deterministic Outputs:** Nested object keys are recursively sorted before computing `manifestHash` (SHA-256) and writing `channel.<name>.manifest.json`. Use `--dry-run` to preview without writing files.

```bash
# Preview canary channel overlay for staging without writing files
npx build-once-spa release-channels --config channels.json --channel canary --env staging --dry-run --json

# Emit per-channel manifests with explicit lockfile fingerprint
npx build-once-spa release-channels --config channels.json --env production --lockfile package-lock.json --out-dir dist/release-channels
```

---

## Reusable GitHub Actions Workflow

Adopt the full preview & release pipeline via [`../../.github/workflows/spa-preview-release.yml`](../../.github/workflows/spa-preview-release.yml):

```yaml
on:
  push:
    branches: [main]
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review, edited, labeled, unlabeled, closed]

jobs:
  spa:
    uses: build-once-spa/Build-Once-SPA-Platform/.github/workflows/spa-preview-release.yml@main
    with:
      app_name: my-portal
      build_command: npm run build
      dist_dir: dist
      spa_bucket_name: ${{ vars.SPA_BUCKET_NAME }}
      cloudfront_distribution_id: ${{ vars.CLOUDFRONT_DISTRIBUTION_ID }}
      spa_site_url: ${{ vars.SPA_SITE_URL }}
    secrets: inherit
```

On a successful merge (`pull_request: closed` with `merged == true`), the reusable workflows clean up the merged PR preview (`pr-N` Firebase channel or `previews/pr-N/` S3 objects). Cleanup failures emit `::warning::` and a job summary but exit 0, so preview cleanup can never block ticket completion. The Firebase REST client also exposes `listPreviewChannels(siteId)` and quota-aware `ensurePreviewChannel(siteId, channelId, ttlSeconds, { openPrNumbers })`, which evicts oldest closed-PR channels on `429 RESOURCE_EXHAUSTED` without touching open PRs or `live`.

---

## Where to Go Next

- [Package Walkthrough (`DEMO.md`) →](./DEMO.md)
- [`@build-once-spa/governance`](../governance/README.md) — Full `GovernanceConfig`, presets, and multi-org GitHub App auth contract
- [`@build-once-spa/cdk-spa-preview`](../cdk-spa-preview/README.md) — Provision the S3 + CloudFront stack targeted by `plan` / `deploy`
- [← Platform Monorepo Hub](../../README.md)
