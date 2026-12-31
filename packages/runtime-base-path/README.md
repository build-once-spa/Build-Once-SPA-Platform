<div align="center">

# `@build-once-spa/runtime-base-path`

**Zero-dependency runtime base-path resolver, Webpack `__webpack_public_path__` initializer, static asset & redirect URL builder, and Smart TV `file://` fallback.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-22c55e.svg)](#quickstart)
[![Targets: ES2022 + ES2017 Legacy](https://img.shields.io/badge/Targets-ES2022%20%2B%20ES2017%20Legacy-0ea5e9.svg)](#quickstart)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Resolution Precedence →**](#resolution-precedence) · [**Full Data Contract →**](#configuration--data-contract) · [**API & Failure Modes →**](#api-reference--failure-modes) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md) · [**Platform Root ↗**](../../README.md)

</div>

> [!IMPORTANT]
> Framework-agnostic (works with plain JS/TS, Web Components, React, Vue, Svelte, or Lit). Ships both a modern **ES2022** entry (`.`) and a legacy **ES2017** entry (`./legacy`) for older Smart TV WebViews (Tizen 4/5, WebOS 4/5, Chromium 53–70).

---

## Problem Solved

1. **Compile-Time `PUBLIC_URL` Lock-In:** Standard Webpack apps freeze `output.publicPath` at build time, forcing separate CI rebuilds for `dev`, `stg`, `prd`, `/previews/pr-142/`, and `/releases/v2.4.0/`.
2. **Broken Lazy Chunks & Static Assets on Subpath Deep Links:** Hard-refreshing `/previews/pr-142/items/99` causes relative `./chunk.js` and root-relative `/images/logo.svg` URLs to `404`.
3. **Open-Redirect Vulnerabilities:** Unsanitized base-path overrides like `//evil.example` or `javascript:...` can hijack full-page redirects if accepted verbatim.
4. **Packaged Smart TV Container Crashes (`file://` / `app://`):** In Tizen `.wgt` and LG WebOS `.ipk` bundles, root-relative `/assets/...` resolves against the device filesystem root instead of the app package, and Chromium 53–70 WebViews lack `globalThis`.

---

## Quickstart

```bash
npm install @build-once-spa/runtime-base-path
```

For legacy Smart TV WebViews (Chromium 53–70), import from the ES2017 subpath:

```ts
import { resolveBasePath, setWebpackPublicPath } from '@build-once-spa/runtime-base-path/legacy';
```

### 1. Webpack 5 Async Entry Bootstrap

ES static imports hoist before top-level code runs. Always invoke `setWebpackPublicPath()` in `src/index.ts` before dynamically importing `./bootstrap`:

```ts
// src/index.ts — entry point in webpack.config.js (with output.publicPath: 'auto')
import { setWebpackPublicPath } from '@build-once-spa/runtime-base-path';

setWebpackPublicPath();
void import('./bootstrap');
```

### 2. Framework-Agnostic Snapshot, Assets & Redirects

```ts
import {
  getRuntimeBasePathSnapshot,
  resolveAppRedirectUrl,
  resolveStaticAssetUrl,
  stripBasePath,
} from '@build-once-spa/runtime-base-path';

const snap = getRuntimeBasePathSnapshot();
// On https://app.example.com/previews/pr-142/items/99:
// { basePath: '/previews/pr-142', publicPath: '/previews/pr-142/', routerBasename: '/previews/pr-142', isPackagedApp: false }

const appRoute = stripBasePath('/previews/pr-142/items/99', snap.basePath); // '/items/99'
const logoSrc = resolveStaticAssetUrl('/images/logo.svg', { basePath: snap.basePath }); // '/previews/pr-142/images/logo.svg'
const loginUrl = resolveAppRedirectUrl('/login', {
  basePath: snap.basePath,
  origin: 'https://app.example.com',
}); // 'https://app.example.com/previews/pr-142/login'
```

### 3. 5-Minute Vite + React / Vue Recipe

Build once with relative assets (`base: './'` in `vite.config.ts`) and derive the router basename, `manifest.webmanifest`, and CSP-nonce-safe boot shell at runtime:

```ts
// src/main.ts — works identically at /, /previews/pr-142/, /pr-42/app/, or /repo/
import {
  getRuntimeBasePathSnapshot,
  resolveStaticAssetUrl,
} from '@build-once-spa/runtime-base-path';

const snap = getRuntimeBasePathSnapshot({
  mountPatterns: [/^\/previews\/[^/]+/, /^\/releases\/[^/]+/, /^\/pr-\d+\/app/],
});

// React Router: <BrowserRouter basename={snap.routerBasename}>
// Vue Router:   createRouter({ history: createWebHistory(snap.routerBasename), routes })
const manifestUrl = resolveStaticAssetUrl('/manifest.webmanifest', { basePath: snap.basePath });
void manifestUrl;
```

For SSR or edge HTML injection with `manifest.webmanifest` (`crossorigin="use-credentials"`) and a strict CSP `nonce`:

```ts
import { transformAppShellHtml } from '@build-once-spa/runtime-base-path';

const html = transformAppShellHtml(indexHtml, {
  mode: 'delayed',
  cspNonce: requestNonce,
  manifestHref: '/pr-42/app/manifest.webmanifest',
  manifestCrossOrigin: 'use-credentials',
  themeStorageKey: 'app-theme',
});
```

---

## Resolution Precedence

`resolveBasePath(options?)` resolves the active mount prefix deterministically. Higher layers always win:

```mermaid
flowchart LR
    A["1. options.override"] --> B["2. runtimeGlobal.__BUILD_ONCE_BASE_PATH__"]
    B --> C["3. <meta name='app-base-path'>"]
    C --> D["4. Packaged Protocol Check (file:/app:/widget:/capacitor:/chrome-extension: -> '/')"]
    D --> E["5. First matching options.mountPatterns entry"]
    E --> F["6. options.defaultBasePath ('/')"]
```

1. **`options.override`** — Explicit caller string (highest precedence; useful in SSR and unit tests).
2. **`runtimeGlobal.__BUILD_ONCE_BASE_PATH__`** — Non-empty trimmed string injected at boot time (e.g., by `@build-once-spa/vite`).
3. **`<meta name="<metaTagName>" content="...">`** — HTML meta tag read via `runtimeGlobal.document.querySelector(...)` (defaults to `metaTagName: 'app-base-path'`).
4. **Packaged-app protocol short-circuit** — If `options.protocol ?? runtimeGlobal.location?.protocol` matches `PACKAGED_APP_PROTOCOLS`, `resolveBasePath()` returns `'/'`, `toPublicPath()` / `resolveStaticAssetUrl()` emit relative `./` URLs, and `resolveAppRedirectUrl()` emits hash routes (`#/...`) unless `origin` is provided.
5. **First matching entry in `options.mountPatterns`** — Tested in order against normalized `options.pathname ?? runtimeGlobal.location?.pathname ?? '/'` (defaults to `DEFAULT_MOUNT_PATTERNS`).
6. **`options.defaultBasePath`** — Fallback when no earlier layer matches (defaults to `'/'`).

---

## Configuration & Data Contract

All TypeScript interfaces are exported from `@build-once-spa/runtime-base-path` (`src/types.ts`).

### `ResolveBasePathOptions`

| Field | Type | Default | Valid Values / Semantics | Description |
| :--- | :--- | :--- | :--- | :--- |
| `override` | `string \| undefined` | `undefined` | Normalized POSIX path (unsafe schemes/protocol-relative values sanitize to `'/'`) | Highest-precedence explicit base path; skips global, `<meta>`, packaged check, and `mountPatterns`. |
| `protocol` | `string \| undefined` | `runtimeGlobal.location?.protocol` | Case-insensitive URL protocol (e.g. `'https:'`, `'file:'`, `'app:'`) | Protocol checked against `PACKAGED_APP_PROTOCOLS`. |
| `pathname` | `string \| undefined` | `runtimeGlobal.location?.pathname ?? '/'` | Any pathname string (normalized via `normalizeBasePath`) | Pathname matched against `mountPatterns`. |
| `mountPatterns` | `readonly BasePathPattern[] \| undefined` | `DEFAULT_MOUNT_PATTERNS` | Array of `string \| RegExp` (replace semantics; not merged with defaults) | Ordered subpath prefixes or regexes defining valid mount prefixes. Regexes auto-anchor at `^` and strip `g`/`y` flags. |
| `defaultBasePath` | `string \| undefined` | `'/'` | Normalized POSIX path | Fallback base path when no override, meta tag, or mount pattern matches. |
| `metaTagName` | `string \| undefined` | `'app-base-path'` | Non-empty HTML `<meta name="...">` attribute | Meta tag name queried on `runtimeGlobal.document`. |
| `runtimeGlobal` | `GlobalRuntimeLike \| undefined` | `getSafeRuntimeGlobal()` (`globalThis` → `window` → `self` → `{}`) | Structural subset containing optional `__BUILD_ONCE_BASE_PATH__`, `__webpack_public_path__`, `location`, `document` | Dependency-injected global object for SSR, WebViews, or Node.js tests. |

### Extended Option Interfaces

| Interface | Extends | Additional Field | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `WebpackPublicPathOptions` | `ResolveBasePathOptions` | `basePath` | `string \| undefined` | `resolveBasePath(options)` | Pre-resolved base path; skips `resolveBasePath()` when defined. |
| `StaticAssetOptions` | `ResolveBasePathOptions` | `basePath` | `string \| undefined` | `resolveBasePath(options)` | Pre-resolved base path to avoid re-resolving on each asset call. |
| `AppRedirectOptions` | `StaticAssetOptions` | `origin` | `string \| undefined` | `undefined` | Optional origin (e.g. `'https://app.example.com'`; trailing slashes stripped) producing an absolute URL and disabling `#/` packaged hash fallback. |

### Built-In Constant Contracts

| Exported Constant | Exact Value | Purpose |
| :--- | :--- | :--- |
| `DEFAULT_MOUNT_PATTERNS` | `[/^\/previews\/[^/]+/, /^\/releases\/[^/]+/]` | Default ephemeral PR preview and pinned release subpath patterns. |
| `PACKAGED_APP_PROTOCOLS` | `['file:', 'app:', 'widget:', 'capacitor:', 'chrome-extension:']` | Local container protocols that switch assets to `./` and redirects to `#/...`. |

### Return Contract (`RuntimeBasePathSnapshot`)

| Field | Type | Example (Subpath HTTPS) | Example (Packaged `file:`) | Description |
| :--- | :--- | :--- | :--- | :--- |
| `basePath` | `string` | `'/previews/pr-142'` | `'/'` | Normalized base path without trailing slash (or `'/'` for root). |
| `publicPath` | `string` | `'/previews/pr-142/'` | `'./'` | Trailing-slash Webpack `__webpack_public_path__`. |
| `routerBasename` | `string` | `'/previews/pr-142'` | `''` | Router basename (`''` for root or packaged apps). |
| `isPackagedApp` | `boolean` | `false` | `true` | Whether `protocol` matched `PACKAGED_APP_PROTOCOLS`. |

### Exported Structural Interfaces (`src/types.ts`)

```ts
export type BasePathPattern = string | RegExp;

export interface MetaElementLike {
  getAttribute(name: string): string | null;
}

export interface DocumentLike {
  querySelector(selector: string): MetaElementLike | null;
}

export interface GlobalRuntimeLike {
  __BUILD_ONCE_BASE_PATH__?: string;
  __webpack_public_path__?: string;
  location?: { protocol?: string; pathname?: string; origin?: string };
  document?: DocumentLike;
}
```

---

## API Reference & Failure Modes

| Export | Signature | Behavior & Failure / Edge-Case Guarantees |
| :--- | :--- | :--- |
| `resolveBasePath` | `(options?: ResolveBasePathOptions) => string` | Never throws on missing DOM/browser globals; unsafe schemes or traversal (`..`) sanitize to `'/'`. |
| `getRuntimeBasePathSnapshot` | `(options?: ResolveBasePathOptions) => RuntimeBasePathSnapshot` | Pure snapshot combining `basePath`, `publicPath`, `routerBasename`, and `isPackagedApp`. |
| `setWebpackPublicPath` | `(options?: WebpackPublicPathOptions) => string` | Sets `runtimeGlobal.__webpack_public_path__` and free-variable `__webpack_public_path__` (safely catching `ReferenceError` outside Webpack); returns assigned `publicPath`. |
| `resolveStaticAssetUrl` | `(assetPath: string, options?: StaticAssetOptions) => string` | Idempotent (will not double-prefix); leaves external (`https://`, `data:`, `blob:`, `//cdn`) URLs untouched; preserves `?query` and `#hash`. |
| `resolveAppRedirectUrl` | `(routePath: string, options?: AppRedirectOptions) => string` | Anchors internal paths to `basePath` (or `#/<route>` on packaged apps without `origin`); leaves external URLs untouched. |
| `stripBasePath` | `(pathname: string, basePath: string) => string` | Strips active mount prefix and returns a leading-`/` app route (or normalized `pathname` if unprefixed). |
| `normalizeBasePath` | `(rawPath: string \| null \| undefined) => string` | Strips `?query`/`#hash`, collapses `//` and `.` / `..`, rejects scheme-qualified (`https:`, `javascript:`) and protocol-relative (`//evil`) strings by returning `'/'`. |
| `toPublicPath` | `(basePath: string, options?: { packagedApp?: boolean }) => string` | Returns `'./'` when `options.packagedApp` is `true`; otherwise `'/'` or `'<normalized>/'`. |
| `toRouterBasename` | `(basePath: string) => string` | Returns `''` for `'/'` and normalized prefix otherwise. |
| `isExternalUrl` | `(url: string) => boolean` | Matches scheme-qualified (`^[a-zA-Z][a-zA-Z0-9+.-]*:`) or protocol-relative (`^//`) URLs. |
| `isPackagedAppProtocol` | `(protocol: string \| null \| undefined) => boolean` | Case-insensitive membership check against `PACKAGED_APP_PROTOCOLS`. |
| `isPackagedAppRuntime` | `(options?: ResolveBasePathOptions) => boolean` | Evaluates `options.protocol ?? runtimeGlobal.location?.protocol`. |
| `transformAppShellHtml` | `(html: string, options: AppShellTransformOptions) => string` | Injects `'prerender'`, `'delayed'`, or `'canvas-only'` shell HTML/CSS, optional `cspNonce` on `<script>`/`<style>`, and optional `manifestHref` (`crossorigin="anonymous" \| "use-credentials"`). |
| `getSafeRuntimeGlobal` | `(explicitGlobal?: GlobalRuntimeLike) => GlobalRuntimeLike` | Falls back through `explicitGlobal` → `globalThis` → `window` → `self` → `{}` without throwing on ES2017 TVs. |

---

## Package Footprint & Benchmarks

- **Tarball (`npm pack`):** `22.6 kB` packed (`118.8 kB` unpacked across ES2022 `dist/` + ES2017 `dist-legacy/`), `0` runtime dependencies.
- **Runtime overhead (Node 24, Apple Silicon):** `resolveBasePath` averages `< 1 µs` per call (`9.06 ms` for 10,000 calls); `transformAppShellHtml` averages `~7.8 µs` per HTML document (`7.76 ms` for 1,000 calls).

---

## Where to Go Next

- [Package Walkthrough (`DEMO.md`) →](./DEMO.md)
- [`@build-once-spa/vite`](../vite-adapter/README.md) — Drop-in Vite plugin built on this package
- [`@build-once-spa/react`](../react-adapter/README.md) · [`@build-once-spa/vue`](../vue-adapter/README.md) — Framework adapters
- [← Platform Monorepo Hub](../../README.md)
