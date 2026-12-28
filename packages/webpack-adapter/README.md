<div align="center">

# `@build-once-spa/webpack`

**Zero-dependency Webpack 5 plugin (`processAssets` hook) pairing synchronous runtime `__webpack_public_path__` bootstrap with bundler-agnostic app-shell transforms.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Peer: Webpack >= 5](https://img.shields.io/badge/Webpack-%3E%3D5.0.0-8DD6F9.svg?logo=webpack&logoColor=black)](https://webpack.js.org/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**API Reference →**](#api-reference) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md) · [**Platform Root ↗**](../../README.md)

</div>

> [!NOTE]
> Built on [`@build-once-spa/runtime-base-path`](../runtime-base-path/README.md). Works seamlessly with or without `HtmlWebpackPlugin` by hooking `compilation.hooks.processAssets`.

---

## Problem Solved

1. **Compile-Time `publicPath` Lock-In:** Standard Webpack builds hardcode `output.publicPath` at build time, breaking deployments under dynamic PR preview subpaths (`/previews/pr-142/`) or pinned releases (`/releases/v2.4.0/`).
2. **Bundler-Agnostic Zero-Flash App Shells:** Reuses `transformAppShellHtml` (`'prerender'`, `'delayed'`, `'canvas-only'`) directly in Webpack builds without copying boot-shell HTML/CSS across templates.
3. **Packaged Smart TV `file://` Parity:** Detects `file:`, `app:`, and `widget:` protocols, sets `__webpack_public_path__ = './'`, and skips `<base href="/">` injection.

---

## Quickstart

```bash
npm install --save-dev @build-once-spa/webpack
npm install @build-once-spa/runtime-base-path
```

```js
// webpack.config.js
import { BuildOnceSpaWebpackPlugin } from '@build-once-spa/webpack';

export default {
  output: { publicPath: './' },
  plugins: [
    new BuildOnceSpaWebpackPlugin({
      appShell: {
        mode: 'delayed',
        label: 'My Webpack SPA',
        delayMs: 180,
      },
    }),
  ],
};
```

---

## Configuration & Data Contract

### `BuildOnceSpaWebpackPluginOptions`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `mountPatterns` | `readonly BasePathPattern[] \| undefined` | `DEFAULT_MOUNT_PATTERNS` | Prefix strings or `RegExp` patterns matched against `location.pathname`. |
| `defaultBasePath` | `string \| undefined` | `'/'` | Normalized fallback base path when no precedence layer matches. |
| `metaTagName` | `string \| undefined` | `'app-base-path'` | `<meta name="...">` override queried before `mountPatterns`. |
| `resolverGlobalName` | `string \| undefined` | `'__BUILD_ONCE_RESOLVE_ASSET__'` | Valid JS identifier assigned on `window`. |
| `injectBaseTag` | `boolean \| undefined` | `true` | Injects `<base href>` on hosted HTTP/HTTPS mounts; skipped on packaged protocols. |
| `packagedProtocols` | `readonly string[] \| undefined` | `PACKAGED_APP_PROTOCOLS` | Protocols treated as packaged Smart TV/mobile containers. |
| `injectBootstrap` | `boolean \| undefined` | `true` | Injects synchronous runtime bootstrap script into `<head>`. |
| `appShell` | `AppShellTransformOptions \| undefined` | `undefined` | Enables `'prerender'`, `'delayed'`, or `'canvas-only'` HTML transformation. |
| `htmlAssetPattern` | `RegExp \| undefined` | `/\.html$/i` | Pattern matching emitted HTML asset filenames. |

---

## API Reference

- `BuildOnceSpaWebpackPlugin` — Webpack 5 plugin tapping `compilation.hooks.processAssets`.
- `transformWebpackHtmlDocument(html, options)` — Pure HTML transform combining `transformAppShellHtml` and runtime bootstrap injection.
- `transformWebpackHtmlAssets(compilation, options, compiler?)` — Transforms all matching `.html` assets in a Webpack compilation.
- `createWebpackRuntimeBootstrapScript(options)` — Emits synchronous ES5/ES2017 `<head>` script setting `__BUILD_ONCE_BASE_PATH__` and `__webpack_public_path__`.
- `assertSafeWebpackIdentifier(name)` / `DEFAULT_WEBPACK_RESOLVER_GLOBAL` — Identifier validation helpers.
- Types: `BuildOnceSpaWebpackPluginOptions`, `WebpackAssetSourceLike`, `WebpackCompilationLike`, `WebpackCompilerLike`.
