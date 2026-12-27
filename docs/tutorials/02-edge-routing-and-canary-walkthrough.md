<div align="center">

# Tutorial 02 — Edge Routing, Preview Gating & Canary Walkthrough (Demos 1–3)

**Screenshot-backed HTTP and browser proofs for runtime base-path resolution (`/` vs. `/previews/pr-142/items/99`), `403`/`302` cookie-gated previews, and cache-safe root canary splits.**

[![Platform DEMO](https://img.shields.io/badge/Hub-DEMO.md-0ea5e9.svg)](../../DEMO.md)
[![Packages: 2](https://img.shields.io/badge/Packages-runtime--base--path%20%7C%20cdk--spa--preview-22c55e.svg)](#demo-1--runtime-base-path-subpath-deep-links-and-missing-asset-guardrails)

**Jump to:** &nbsp; [**← Visual Demo Hub**](../../DEMO.md) &nbsp;·&nbsp; [**Demo 1: Subpath & 404 Guardrails →**](#demo-1--runtime-base-path-subpath-deep-links-and-missing-asset-guardrails) &nbsp;·&nbsp; [**Demo 2: Preview Gate 403/302 →**](#demo-2--edge-preview-access-gating-and-tv-friendly-cookie-bootstrap) &nbsp;·&nbsp; [**Demo 3: Cache-Safe Canary →**](#demo-3--cache-safe-canary-progressive-rollout-at-root-) &nbsp;·&nbsp; [**Tutorial 03: CLI, TV & Publishing →**](./03-cli-smart-tv-and-publishing-walkthrough.md) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **Plain-Language Key Terms:** **Bare-Prefix Normalization** = redirecting `/previews/pr-142` to `/previews/pr-142/` (`302`) so relative `./` requests stay inside the preview directory · **Open-Redirect Sanitization** = collapsing `//evil.example` inputs to `'/'` so runtime base-path values can never redirect users off-origin · **Canary Cache-Key Variance** = including `spa_release_channel` cookie and `?release=` query parameters in CloudFront's HTML cache key so canary HTML is never served to stable users.

---

## Demo 1 — Runtime Base-Path, Subpath Deep Links and Missing-Asset Guardrails

**Pain Points Solved:** `Problem 1` (per-environment rebuild drift, broken subpath deep links & lazy chunks) and `Problem 2` (shared-staging collisions).

### Happy Paths

Both screenshots below were captured from the **exact same compiled artifact** (`v2.4.0-stable`, `commitSha: 1111aaaa2222bbbb`) served by the local CloudFront Functions JS 2.0 + S3 simulator:

#### 1A. Production Root Mount (`/`)
![Root production mount rendering at / with resolvedBasePath "/" and async chunk loaded](../demo/assets/01-root-mount.png)

#### 1B. Bare Subpath Normalization (`/previews/pr-142` -> `302 /previews/pr-142/`)
Visiting a bare mount without a trailing slash would otherwise break relative `./` requests against `/previews/`. The CloudFront Function normalizes it immediately at the edge:

```http
HTTP/1.1 302 Found
location: /previews/pr-142/
```

#### 1C. Hard-Refreshed PR Preview Deep Link (`/previews/pr-142/items/99`)
![Hard-refreshed PR preview deep link rendering at /previews/pr-142/items/99 with resolvedBasePath "/previews/pr-142" and webpackPublicPath "/previews/pr-142/"](../demo/assets/02-pr-preview-deep-link.png)

| Diagnostic Field | Screenshot 1A (Root `/`) | Screenshot 1C (PR Preview Deep Link) | What It Proves |
| :--- | :--- | :--- | :--- |
| `pathname` | `"/"` | `"/previews/pr-142/items/99"` | Nested SPA route loaded directly via hard refresh (`200 text/html`), not client navigation |
| `resolvedBasePath` | `"/"` | `"/previews/pr-142"` | Derived dynamically at boot by `resolveBasePath()` — zero compile-time `PUBLIC_URL` |
| `webpackPublicPath` | `"/"` | `"/previews/pr-142/"` | Assigned synchronously **before** `import('./bootstrap')`, so code-split chunks never 404 from `/items/` |
| `version.commitSha` | `"1111aaaa2222bbbb"` | `"1111aaaa2222bbbb"` | **Byte-for-byte identical artifact** verified in PR preview and promoted to production |
| Async chunk banner | `active mount: /` | `active mount: /previews/pr-142` | Proves dynamic JS chunks and `./version.json` resolved under the active prefix |

### Sad Paths and Guardrails

#### 1D. Missing Static Asset Returns Clean `404` (Never Rewritten to `index.html`)
Naive SPA setups rewrite every missing path to `index.html`, turning a missing JS chunk into an opaque `Unexpected token '<'` MIME-type crash. Here, any path with a file extension passes straight through to S3 and returns a clean `404`:

```http
GET /assets/does-not-exist.js HTTP/1.1

HTTP/1.1 404 Not Found
content-type: text/plain; charset=utf-8

404 Not Found in simulated S3 origin
```

#### 1E. Malformed Base-Path and Open-Redirect Sanitization (`normalizeBasePath`)
Protocol-relative URLs (`//evil.example`, `///evil.example`) and dot-traversal inputs are neutralized at boot rather than producing off-origin redirects or broken asset prefixes:

```json
{
  "protocolRelative": "/",
  "tripleSlash": "/",
  "dotTraversal": "/admin",
  "validSubpath": "/previews/pr-142"
}
```

---

## Demo 2 — Edge Preview Access Gating and TV-Friendly Cookie Bootstrap

**Pain Points Solved:** `Problem 2` (unprotected internal PR previews on public CDN domains & Smart TV QA lab auth friction where physical TVs cannot attach custom HTTP headers).

### Sad Paths (Blocked at CloudFront Edge, Zero S3 Origin Hits)

#### 2A. Unauthenticated Request to `/previews/pr-142/`
When `previewAccessControl` is enabled, any unauthenticated request to `/previews/*` is rejected inside the CloudFront Viewer-Request Function with `Cache-Control: no-store` so the CDN never caches the denial:

![Unauthorized request to /previews/pr-142/ blocked at CloudFront edge with 403 plain-text response](../demo/assets/03-preview-gate-403.png)

```http
GET /previews/pr-142/ HTTP/1.1

HTTP/1.1 403 Forbidden
content-type: text/plain; charset=utf-8
cache-control: no-store

Preview access requires an authorized token or allowlisted IP.
```

#### 2B. Invalid or Tampered Preview Token (`?preview_token=wrong-token`)
Submitting a wrong token receives the same immediate edge `403` without setting any cookie or forwarding traffic to S3:

```http
GET /previews/pr-142/?preview_token=wrong-token HTTP/1.1

HTTP/1.1 403 Forbidden
cache-control: no-store

Preview access requires an authorized token or allowlisted IP.
```

### Happy Paths (Authorized Bootstrap and Public Route Isolation)

#### 2C. One-Time `?preview_token` Cookie Bootstrap (`302`, Token Stripped from URL)
Opening a single QA link or QR code on a Smart TV or browser (`/previews/pr-142/items/99?preview_token=qa-secret`) validates the token at the edge, sets a scoped `HttpOnly; Secure; SameSite=Lax` cookie, and immediately redirects (`302`) to the clean deep link:

```http
GET /previews/pr-142/items/99?preview_token=qa-secret HTTP/1.1

HTTP/1.1 302 Found
location: /previews/pr-142/items/99
set-cookie: spa_preview_token=qa-secret; HttpOnly; Secure; SameSite=Lax; Path=/previews; Max-Age=43200
cache-control: no-store
```

#### 2D. Unlocked Deep Link Rendering Cleanly After `302` (While `/` and `/releases/*` Stay Public)
The browser follows the `302` automatically with the new cookie; `/previews/pr-142/items/99`, its async chunks, and its `version.json` manifest authorize cleanly while public production `/` and pinned `/releases/*` routes never require a preview token:

![Unlocked PR preview rendering at /previews/pr-142/items/99 after 302 cookie bootstrap with query token stripped](../demo/assets/03b-preview-unlocked-after-302.png)

---

## Demo 3 — Cache-Safe Canary Progressive Rollout at Root `/`

**Pain Points Solved:** `Problem 3` (reducing big-bang release blast radius while making CDN stable/canary cache cross-pollution structurally impossible).

### Happy Paths

#### 3A. Transparent Root Canary Override (`/?release=canary`)
Configuring `canary: { canaryReleasePath: '/releases/v2.5.0-rc1', rolloutPercentage: 10 }` splits root `/` traffic deterministically by viewer IP (FNV-1a) with sticky `spa_release_channel` cookies and deterministic QA overrides (`?release=canary` / `?release=stable`):

![Canary release v2.5.0-rc1 served transparently at root / with cacheKeyVariance diagnostics](../demo/assets/04-canary-override.png)

- **Browser URL stays at root (`/`):** End users and deep links never see `/releases/v2.5.0-rc1` in the address bar.
- **Origin rewrite happens at the edge:** `edgeOriginPrefix` resolves to `"/releases/v2.5.0-rc1"`, serving immutable release `v2.5.0-rc1` (`commitSha: 2222bbbb3333cccc`) side-by-side with `v2.4.0-stable`.
- **Zero-rebuild rollback:** Setting `rolloutPercentage: 0` immediately routes 100% of root traffic back to the stable build without recompiling.

### Sad Paths and Guardrails

#### 3B. Canary Never Hijacks PR Previews or Pinned Releases
Even if a tester appends `?release=canary` to a PR preview URL (or carries a canary cookie from `/`), the CloudFront Function isolates canary routing strictly to root `/` so `/previews/*` and `/releases/*` are never hijacked:

```http
GET /previews/pr-142/version.json?release=canary HTTP/1.1
Cookie: spa_preview_token=qa-secret

HTTP/1.1 200 OK
x-simulated-origin-uri: /previews/pr-142/version.json

{"releaseId":"v2.4.0-stable","channel":"stable","commitSha":"1111aaaa2222bbbb","ref":"main","builtAt":"2026-01-01T00:00:00.000Z"}
```

#### 3C. Structural Prevention of CDN Canary Cache Poisoning
When `canary` is configured on `BuildOnceSpaConstruct`, CDK automatically configures `HtmlEntryCachePolicy` to vary its cache key by both `cookie:spa_release_channel` and `query:release`—verified automatically by `npm run test:cdk` so CloudFront can never cache a canary `index.html` and serve it to stable users.

---

## Where to Go Next

- **Status:** Tutorial 2 of 3 complete — you have verified all edge routing, preview access gating, and canary cache-isolation proofs.
- **Next Logical Steps:** [**Tutorial 03: CLI, Smart TV & Publishing Walkthrough →**](./03-cli-smart-tv-and-publishing-walkthrough.md) &nbsp;·&nbsp; [**← Back to Visual Demo Hub**](../../DEMO.md) &nbsp;·&nbsp; [**📚 Tutorials Index →**](./README.md)
