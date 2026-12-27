<div align="center">

# `@build-once-spa/client-router`

**Strict-TypeScript, zero-framework browser router and query-sync toolkit for root `/`, subpath previews, hosted hash routes, and packaged Smart TV `file://` / `app://` runtimes.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Dependencies: 1](https://img.shields.io/badge/Runtime%20Dependencies-1-22c55e.svg)](#quickstart)
[![Targets: ES2022](https://img.shields.io/badge/Target-ES2022-0ea5e9.svg)](#quickstart)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Options & Defaults →**](#configuration--data-contract) · [**API & Edge Contract →**](#api-reference--edge-contract) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md) · [**Platform Root ↗**](../../README.md)

</div>

> [!IMPORTANT]
> Framework-agnostic (works with plain TS, Web Components, React, Vue, or Svelte). Runtime dependency is only [`@build-once-spa/runtime-base-path`](../runtime-base-path/README.md); apps own their route tables, view renderers, nav labels, and DOM policy.

---

## Problem Solved

1. **Duplicated navigation lifecycles:** every SPA surface hand-rolled base-path detection, `location`/`history` reads, push/replace de-dupe, `popstate`/`hashchange` listeners, and teardown.
2. **Subpath and packaged-TV drift:** hard-refreshing `/previews/pr-142/items/99` or launching a Tizen/WebOS `file:` bundle needs one consistent pathname-vs-hash contract.
3. **Ad-hoc query sync:** persona/lens URL updates duplicated `URLSearchParams` + `history.replaceState` snippets without SSR guards or history-state preservation.
4. **External URL corruption:** external `https://`, `//cdn`, or `data:` targets must never receive a base-path prefix.

---

## Quickstart

```bash
npm install @build-once-spa/client-router
```

```ts
import {
  createClientRouter,
  syncQueryParam,
} from '@build-once-spa/client-router';

const router = createClientRouter({
  routes: [
    { path: '/', view: 'home', title: 'Home' },
    { path: '/items/:id', view: 'details' },
    { path: '/enclave/:id', view: 'enclave' },
    { path: '*', view: 'not-found' },
  ],
});

// Hosted root: basePath '/', href '/items/42', asset '/assets/app.js'
// Subpath /previews/pr-142/items/42: basePath '/previews/pr-142',
// href '/previews/pr-142/items/42', asset '/previews/pr-142/assets/app.js'
// Packaged file:///opt/tv/index.html#/items/42: href '#/items/42', asset './assets/app.js'
const current = router.resolveCurrent();
const stop = router.start(); // popstate in history mode, hashchange in hash mode
router.subscribe((state) => render(state.matched?.view));
router.navigate('/items/42?tab=details');
syncQueryParam('lens', 'cto'); // updates ?lens=cto via history.replaceState
stop(); // idempotent listener cleanup
```

Hosted hash routes (e.g. an `/enclave/:id` demo at `/defense/#/enclave/nipr-dev`):

```ts
const hashRouter = createClientRouter({
  routes: [{ path: '/', view: 'overview' }, { path: '/enclave/:id', view: 'enclave' }],
  historyMode: 'hash',
});
```

---

## Configuration & Data Contract

All TypeScript interfaces are exported from `@build-once-spa/client-router` (`src/types.ts`).

### `CreateClientRouterOptions<TView>`

| Field | Type | Default | Valid Values / Semantics | Description |
| :--- | :--- | :--- | :--- | :--- |
| `routes` | `ReadonlyArray<RouteDefinition<TView>> \| undefined` | `[]` | Ordered patterns with static, `:param`, and `*` wildcard segments | App-owned route table; matching is deterministic first-match-wins. |
| `historyMode` | `'auto' \| 'history' \| 'hash' \| undefined` | `'auto'` | `'auto'` resolves to `'hash'` on packaged protocols (`file:`, `app:`, `widget:`, `capacitor:`, `chrome-extension:`) and `'history'` otherwise | Explicit `'hash'` supports hosted hash routes under the active base path. |
| `eventBus` | `RouterEventBusLike \| null \| undefined` | `null` | Any structural `{ emit(type, detail) }` object (including `@openwebclient/core` EventBus) | Emits `'router:change'` with the active `RouteState` on every resolve/navigate/notify. |
| `runtimeGlobal` | `RouterRuntimeGlobalLike \| undefined` | browser `window` / `globalThis` fallback | Injected global with `location`, `history`, event listener hooks, optional `document` and base-path globals | Enables SSR, unit tests, and legacy WebView injection without touching globals. |
| `override` | `string \| undefined` | `runtime-base-path` precedence | Normalized POSIX path (highest precedence) | Explicit base-path override forwarded to `resolveBasePath`. |
| `mountPatterns` | `readonly BasePathPattern[] \| undefined` | `runtime-base-path` defaults (`/previews/<id>`, `/releases/<tag>`) | Ordered string prefixes or regexes | Subpath mount detection forwarded to `resolveBasePath`. |
| `defaultBasePath` | `string \| undefined` | `'/'` | Normalized POSIX path | Fallback base path forwarded to `resolveBasePath`. |
| `metaTagName` | `string \| undefined` | `'app-base-path'` | Non-empty meta tag name | Runtime base-path meta tag forwarded to `resolveBasePath`. |
| `protocol` | `string \| undefined` | `location.protocol` | e.g. `'https:'`, `'file:'`, `'app:'` | Protocol override forwarded to `resolveBasePath` and packaged detection. |
| `pathname` | `string \| undefined` | `location.pathname` | Pathname string | Pathname override forwarded to `resolveBasePath`; also seeds a synthetic location for SSR base/path tests. |

### Router Contract (`ClientRouter<TView>`)

| Member | Signature | Behavior & Edge Guarantees |
| :--- | :--- | :--- |
| `basePath` | `string` | Active normalized mount prefix (`'/'` for root/packaged). |
| `publicPath` | `string` | Trailing-slash public path (`'/'`, `'/previews/pr-142/'`, or `'./'` on packaged apps). |
| `packaged` | `boolean` | True when the runtime protocol matches a packaged app container. |
| `historyMode` | `'history' \| 'hash'` | Resolved effective mode after applying `'auto'` packaged detection. |
| `getCurrent()` | `() => RouteState<TView>` | Last resolved/navigated state without re-reading the browser. |
| `resolveCurrent()` | `() => RouteState<TView>` | Re-reads the browser location, matches the route table, notifies listeners, emits `'router:change'`. Never throws without DOM. |
| `navigate(target, { replace? })` | `(string, { replace?: boolean }) => RouteState<TView>` | Normalizes leading/trailing slashes, parses query, resolves href, and pushes/replaces. Same normalized path+query (order-insensitive) or `replace: true` calls `replaceState`. External targets return state with untouched `href` and never touch history. |
| `start()` | `() => Unsubscribe` | Registers `popstate` (history mode) or `hashchange` (hash mode), resolves current immediately, and returns an idempotent cleanup. Missing `window`/`history` is safe. |
| `subscribe(listener)` | `(state) => Unsubscribe` | Adds listener invoked on every state notification; returned unsubscribe is idempotent. |
| `resolveHref(appPath)` | `(string) => string` | Hosted: base-prefixed pathname; hash: `#/route` on packaged or `/<base>/#/route` hosted; external URLs untouched. |
| `resolveAsset(assetPath)` | `(string) => string` | Delegates to `resolveStaticAssetUrl` with active base path/protocol (`./` on packaged, idempotent, external untouched). |

### Route Matching & Query Helpers

| Export | Signature | Behavior & Edge Guarantees |
| :--- | :--- | :--- |
| `matchRoutePattern` | `(routes, appPath) => { matched, params }` | Normalizes leading/trailing slashes and query/hash; decodes `:param` safely (malformed escapes fall back to raw segment); captures `*` remainder in `params.wildcard`; unknown paths return `{ matched: null, params: {} }`. |
| `parseQuery` | `(search: string \| null \| undefined) => Record<string, string>` | Accepts leading `?` or raw text; repeated keys last-write-wins; `+` decodes to space; malformed escapes fall back to raw text. |
| `serializeQuery` | `(params: QueryUpdates) => string` | Encodes keys/values, skips `null`/`undefined`, preserves empty strings, no leading `?`. |
| `updateQueryString` | `(search, updates) => string` | Sets values and deletes `null`/`undefined` keys; returns `'?' + serialized` or `''`. |
| `queriesEqual` | `(left, right) => boolean` | Order-insensitive query map equality used for navigation de-dupe. |
| `replaceQueryParams` | `(updates, options?) => string` | Updates `location.search` via injected/default `history.replaceState`, preserving pathname/search/hash and history state; returns updated URL or `''` when unavailable/throwing. |
| `syncQueryParam` | `(key, value, options?) => string` | Single-key convenience over `replaceQueryParams` (pass `null`/`undefined` to delete). |
| `normalizeAppPath` | `(rawPath: string) => string` | Collapses slashes/dot segments, strips query/hash/trailing slash, rejects unsafe scheme inputs to `'/'`. |
| `parseAppTarget` | `(target: string) => ParsedAppTarget` | Splits navigation target into normalized path, raw query text, query map, and route-with-query. |
| `resolveBrowserHref` / `buildRouterHref` | `(appPath, context) => ResolvedBrowserHref \| string` | Pure href resolver for history vs hash and root/subpath/packaged contexts; external URLs untouched. |
| `buildHostedHref` | `(appPathWithQuery, basePath) => string` | Prefixes a normalized app path with the active hosted base path. |

### `RouteState<TView>`

```ts
interface RouteState<TView extends string = string> {
  readonly path: string;        // app path after base-path stripping, normalized
  readonly params: Record<string, string>;
  readonly query: Record<string, string>;
  readonly matched: RouteDefinition<TView> | null;
  readonly href?: string;       // browser-facing href/address when available
}
```

---

## Behavioral Guarantees

- **SSR/no-DOM safety:** creating, resolving, navigating, starting, and stopping without `window`/`history` never throws; reads resolve to `/` and navigation returns deterministic state with an href.
- **Packaged hash mode:** `file:`/`app:` runtimes read `#/route?query`, resolve relative `./` assets, emit `#/route` hrefs, and subscribe to `hashchange`.
- **Hosted hash mode:** explicit `historyMode: 'hash'` keeps the base path in the pathname (`/defense/#/enclave/nipr-dev`) and subscribes to `hashchange`.
- **History de-dupe:** repeated identical navigation calls `replaceState` rather than pushing duplicate entries; normalized paths (`/items/1/` vs `/items/1`) and reordered query maps are treated as the same location.
- **External URLs:** `https://`, `//cdn`, `data:`, `blob:`, and other scheme-qualified targets are never base-path-prefixed, and `navigate` does not mutate history for them.
- **Idempotent teardown:** both `start()` cleanup and `subscribe()` unsubscribe can be called repeatedly; listener removal occurs at most once.
- **Modern browser floor:** ships ES2022 ESM (`dist/` with `.d.ts.map`/`.js.map`, `src/` included). Legacy ES2017 Smart TV containers should bundle/transpile this package through their app build or stay on `@build-once-spa/runtime-base-path/legacy` for base-path-only needs.

---

## Where to Go Next

- [Package Walkthrough (`DEMO.md`) →](./DEMO.md)
- [`@build-once-spa/runtime-base-path`](../runtime-base-path/README.md) — Base-path, public-path, and asset/redirect primitives
- [← Platform Monorepo Hub](../../README.md)
