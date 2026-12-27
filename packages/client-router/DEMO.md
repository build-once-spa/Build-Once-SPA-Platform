<div align="center">

# `@build-once-spa/client-router` — Behavioral Walkthrough & Demo

**Root/subpath mounts, packaged Smart TV hash routing, hosted hash routes, query sync, listener teardown, and SSR safety**

[![Package README](https://img.shields.io/badge/Docs-Package%20README-0ea5e9.svg)](./README.md)
[![Platform Demo](https://img.shields.io/badge/Platform-Full%20DEMO.md-6366f1.svg)](../../DEMO.md)
[![Runtime Dependency](https://img.shields.io/badge/Runtime%20Dependency-runtime--base--path-22c55e.svg)](../runtime-base-path/README.md)

[<kbd>&nbsp;Package README&nbsp;</kbd>](./README.md) [<kbd>&nbsp;Routing Matrix&nbsp;</kbd>](#routing-matrix) [<kbd>&nbsp;Query Sync&nbsp;</kbd>](#query-sync) [<kbd>&nbsp;Teardown Proof&nbsp;</kbd>](#listener-teardown--ssr-proof) [<kbd>&nbsp;Run Locally&nbsp;</kbd>](#interactive-local-runbook)

</div>

> [!NOTE]
> All examples below are executable behavioral contracts covered by co-located `node:test` suites under `packages/client-router/src/__tests__/` — no DOM or network required.

<details>
<summary><b>Table of Contents</b></summary>

- [Walkthrough Coverage](#walkthrough-coverage)
- [Routing Matrix](#routing-matrix)
- [Query Sync](#query-sync)
- [Listener Teardown & SSR Proof](#listener-teardown--ssr-proof)
- [Interactive Local Runbook](#interactive-local-runbook)

</details>

---

## Walkthrough Coverage

| Scenario | API Exercised | Expected Result |
| :--- | :--- | :--- |
| **Root `/` Mount** | `createClientRouter()`, `resolveCurrent()` | `basePath: "/"`, `publicPath: "/"`, `historyMode: "history"` |
| **Subpath `/previews/pr-142/...`** | `resolveCurrent()`, `resolveHref()`, `resolveAsset()` | `basePath: "/previews/pr-142"`, app path `/items/42`, asset `/previews/pr-142/img/a.png` |
| **Packaged `file://` / `app://`** | `historyMode: "auto"` / `"hash"`, `resolveAsset()` | `packaged: true`, `publicPath: "./"`, href `#/items/42`, asset `./img/a.png` |
| **Hosted Hash Mode** | `historyMode: "hash"` | href `/defense/#/enclave/nipr-dev`, route params `{ id: "nipr-dev" }` |
| **Params & Wildcard** | `matchRoutePattern()` | `:id` decoded safely, `*` captured in `params.wildcard`, unknown routes deterministic |
| **History De-dupe** | repeated `navigate()` | first call pushes, duplicates/normalized paths replace; `router:change` emitted each time |
| **Query Sync** | `syncQueryParam()`, `replaceQueryParams()` | `?lens=cto` replaced in place, other params/hash/history state preserved |
| **Teardown & SSR** | `start()`, `subscribe()`, no-DOM `createClientRouter()` | cleanup idempotent, no listener leaks, no throws without `window`/`history` |

---

## Routing Matrix

### 1. Hosted Subpath Deep Link

```json
{
  "input": {
    "runtimeGlobal": {
      "location": {
        "protocol": "https:",
        "pathname": "/previews/pr-77/items/doc-9",
        "search": "?tab=episodes"
      }
    }
  },
  "result": {
    "basePath": "/previews/pr-77",
    "publicPath": "/previews/pr-77/",
    "path": "/items/doc-9",
    "params": { "id": "doc-9" },
    "query": { "tab": "episodes" },
    "resolveHref": "/previews/pr-77/watch/doc-9",
    "resolveAsset": "/previews/pr-77/img/a.png"
  }
}
```

### 2. Packaged Smart TV `file://` Hash Route

```json
{
  "location": {
    "protocol": "file:",
    "pathname": "/opt/tv/index.html",
    "hash": "#/watch/ep-42?t=10"
  },
  "result": {
    "packaged": true,
    "historyMode": "hash",
    "publicPath": "./",
    "path": "/watch/ep-42",
    "params": { "id": "ep-42" },
    "query": { "t": "10" },
    "resolveHref": "#/items/42",
    "resolveAsset": "./img/a.png"
  }
}
```

### 3. Hosted Explicit Hash Mode (`/defense/#/enclave/:id`)

```json
{
  "options": { "historyMode": "hash", "basePath": "/defense" },
  "href": "/defense/#/enclave/scif?mode=audit",
  "path": "/enclave/scif",
  "params": { "id": "scif" },
  "query": { "mode": "audit" }
}
```

### 4. External URL Guardrail

```json
{
  "resolveHref('https://example.com/login')": "https://example.com/login",
  "resolveHref('//cdn.example.com/x')": "//cdn.example.com/x",
  "resolveAsset('https://cdn.example.com/a.js')": "https://cdn.example.com/a.js",
  "navigate('https://example.com/logout')": {
    "mutatesHistory": false,
    "prefixesBasePath": false
  }
}
```

---

## Query Sync

`replaceQueryParams` and `syncQueryParam` update only `location.search` through `history.replaceState`, preserving pathname, hash, unrelated params, and history state; nullish values delete keys. Without a browser history they return `""` and never throw.

```json
{
  "before": "/app/settings?lens=designer&keep=1#view",
  "updates": { "lens": "cto", "keep": null, "added": 2 },
  "after": "/app/settings?lens=cto&added=2#view",
  "historyState": { "preserved": true }
}
```

---

## Listener Teardown & SSR Proof

- **History mode:** `start()` registers `popstate`, resolves immediately, updates state when the handler fires, and removes exactly one listener across repeated cleanup calls.
- **Hash mode:** `start()` registers `hashchange`, reads updated `#/route?query` state, and cleanup is idempotent.
- **SSR/no-DOM:** `createClientRouter()` without `runtimeGlobal` resolves `/`, returns hrefs for `navigate`, resolves assets/hrefs, and returns no-op cleanup functions without throwing.
- **Event bus:** every resolve/navigate emits `'router:change'` with the active `RouteState`, structurally compatible with `@openwebclient/core` EventBus.

---

## Interactive Local Runbook

<details>
<summary><b>Run `@build-once-spa/client-router` verification commands locally</b></summary>

```bash
# Run package unit tests (routing matrix, query sync, listeners, SSR)
npm test --workspace=@build-once-spa/client-router

# Typecheck source + co-located tests with strict compiler flags
npm run typecheck --workspace=@build-once-spa/client-router

# Build ESM dist/ declarations and source maps
npm run build --workspace=@build-once-spa/client-router
```

</details>
