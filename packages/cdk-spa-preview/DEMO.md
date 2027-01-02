<div align="center">

# `@build-once-spa/cdk-spa-preview` — Visual Walkthrough & Demo

**CloudFront Functions JS 2.0 subpath routing, edge preview gating (`403` vs `302` cookie bootstrap), cache-safe canary rollouts & CDK CloudFormation assertions**

[![Package README](https://img.shields.io/badge/Docs-Package%20README-0ea5e9.svg)](./README.md)
[![Platform Demo](https://img.shields.io/badge/Platform-Full%20DEMO.md-6366f1.svg)](../../DEMO.md)
[![AWS CDK v2](https://img.shields.io/badge/AWS%20CDK-%5E2.150.0-FF9900.svg?logo=amazonaws&logoColor=white)](https://docs.aws.amazon.com/cdk/v2/guide/home.html)

[<kbd>&nbsp;Package README&nbsp;</kbd>](./README.md) [<kbd>&nbsp;Happy Paths&nbsp;</kbd>](#happy-paths) [<kbd>&nbsp;Sad Paths & Guardrails&nbsp;</kbd>](#sad-paths--guardrails) [<kbd>&nbsp;Interactive Runbook&nbsp;</kbd>](#interactive-local-runbook) [<kbd>&nbsp;Full Platform Demo&nbsp;</kbd>](../../DEMO.md)

</div>

> [!NOTE]
> Every HTTP transition and screenshot below executes the exact CloudFront Function JS 2.0 code emitted by `createViewerRequestFunctionCode()` via `tools/local-edge-server/server.ts`—zero AWS credentials required.

<details>
<summary><b>Table of Contents</b></summary>

- [Walkthrough Coverage](#walkthrough-coverage)
- [Happy Paths](#happy-paths)
- [Sad Paths & Guardrails](#sad-paths--guardrails)
- [Interactive Local Runbook](#interactive-local-runbook)

</details>

---

## Walkthrough Coverage

| Scenario | Feature Exercised | Verified Behavior |
| :--- | :--- | :--- |
| **Bare Subpath Normalization** | `createViewerRequestFunctionCode()` | `/previews/pr-142` -> `302 /previews/pr-142/` |
| **Preview Token Bootstrap (`302`)** | `previewAccessControl` | `?preview_token=qa-secret` sets `HttpOnly; Secure; SameSite=Lax; Path=/previews` cookie & strips secret |
| **Edge Preview Gate (`403`)** | `previewAccessControl` | Missing/invalid token returns `403` + `cache-control: no-store`, zero S3 hits |
| **Canary Progressive Rollout** | `canary` + `HtmlEntryCachePolicy` | Serves `/releases/v2.5.0-rc1` at `/` with cookie + query cache-key variance |
| **Missing Static Asset (`404`)** | Extension passthrough | `/assets/does-not-exist.js` returns plain `404` (never `index.html`) |
| **CloudFormation Template Assertions** | `BuildOnceSpaConstruct` | Enforces S3 `BLOCK_ALL`, OAC, 14-day preview lifecycle, and Canary cache-key variance |

---

## Happy Paths

### 1. One-Time TV-Friendly `?preview_token` Cookie Bootstrap -> Unlocked Deep Link

```http
GET /previews/pr-142/items/99?preview_token=qa-secret HTTP/1.1

HTTP/1.1 302 Found
location: /previews/pr-142/items/99
set-cookie: spa_preview_token=qa-secret; HttpOnly; Secure; SameSite=Lax; Path=/previews; Max-Age=43200
cache-control: no-store
```

![Unlocked PR preview rendering at /previews/pr-142/items/99 after 302 cookie bootstrap with query token stripped](../../docs/demo/assets/03b-preview-unlocked-after-302.png)

### 2. Transparent Cache-Safe Canary Rollout at Root `/` (`/?release=canary`)

![Canary release v2.5.0-rc1 served transparently at root / with cacheKeyVariance diagnostics](../../docs/demo/assets/04-canary-override.png)

- Browser URL stays at `/` while `edgeOriginPrefix` rewrites origin fetches to `/releases/v2.5.0-rc1`.
- Setting `rolloutPercentage: 0` rolls back 100% of root traffic immediately with zero rebuilds.

---

## Sad Paths & Guardrails

### 1. Unauthenticated / Wrong-Token Preview Blocked at CloudFront Edge (`403 no-store`)

![Unauthorized request to /previews/pr-142/ blocked at CloudFront edge with 403 plain-text response](../../docs/demo/assets/03-preview-gate-403.png)

```http
HTTP/1.1 403 Forbidden
content-type: text/plain; charset=utf-8
cache-control: no-store

Preview access requires an authorized token or allowlisted IP.
```

### 2. Canary Isolation & Incomplete Custom-Domain Fail-Fast

- `?release=canary` on `/previews/pr-142/version.json` never hijacks the preview origin (`x-simulated-origin-uri: /previews/pr-142/version.json`).
- Passing partial custom-domain props fails fast during `cdk synth`:

```text
Error: Custom domain requires domainName, hostedZoneId, and zoneName together.
```

---

## Interactive Local Runbook

<details>
<summary><b>Run CloudFront Function tests, CDK CloudFormation assertions & local edge server</b></summary>

```bash
# Unit tests for Viewer-Request Function (rewrites, gating, canary)
npm test --workspace=@build-once-spa/cdk-spa-preview

# CloudFormation template assertions (S3 BLOCK_ALL, OAC, lifecycle, Canary cache key)
npm run test:cdk

# Start local edge simulator with preview gate + 50% canary split
node tools/local-edge-server/server.ts --preview-token qa-secret --canary-pct 50
```

</details>
