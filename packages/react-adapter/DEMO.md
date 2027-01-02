<div align="center">

# `@build-once-spa/react` — Visual Walkthrough & Demo

**React 18+ Context, React Router `basename`, `<StaticImg>` asset resolution & deterministic test overrides**

[![Package README](https://img.shields.io/badge/Docs-Package%20README-0ea5e9.svg)](./README.md)
[![Platform Demo](https://img.shields.io/badge/Platform-Full%20DEMO.md-6366f1.svg)](../../DEMO.md)
[![React >= 18](https://img.shields.io/badge/React-%3E%3D18.0.0-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)

[<kbd>&nbsp;Package README&nbsp;</kbd>](./README.md) [<kbd>&nbsp;Happy Paths&nbsp;</kbd>](#happy-paths) [<kbd>&nbsp;Sad Paths & Guardrails&nbsp;</kbd>](#sad-paths--guardrails) [<kbd>&nbsp;Interactive Runbook&nbsp;</kbd>](#interactive-local-runbook) [<kbd>&nbsp;Full Platform Demo&nbsp;</kbd>](../../DEMO.md)

</div>

> [!TIP]
> Pair this walkthrough with the runnable starter in [`examples/react-webpack`](../../examples/react-webpack) to see Webpack 5 async bootstrapping (`setWebpackPublicPath()` -> `import('./bootstrap')`) running live on `/` and `/previews/pr-142/`.

<details>
<summary><b>Table of Contents</b></summary>

- [Walkthrough Coverage](#walkthrough-coverage)
- [Happy Paths](#happy-paths)
- [Sad Paths & Guardrails](#sad-paths--guardrails)
- [Interactive Local Runbook](#interactive-local-runbook)

</details>

---

## Walkthrough Coverage

| Scenario | API Exercised | Verified Behavior |
| :--- | :--- | :--- |
| **React Router Subpath Mounting** | `getReactRouterBasename()` | Returns `""` on `/` and `"/previews/pr-142"` on `/previews/pr-142/items/99` |
| **Context & Hook Snapshot** | `RuntimeBasePathProvider`, `useRuntimeBasePath()` | Memoizes `{ basePath, publicPath, routerBasename, isPackagedApp, assetUrl, redirectUrl }` |
| **Local vs. External Images** | `<StaticImg src="..." />` | Prefixes `/images/logo.svg` -> `/previews/pr-142/images/logo.svg`; leaves `https://` & `data:` untouched |
| **Auth / Full-Page Redirects** | `redirectUrl('/login', origin)` | Anchors to `https://app.example.com/previews/pr-142/login` (or `#/login` on `file://`) |
| **Sad Path: Early Static Import Trap** | Webpack entry split | Demonstrates why `setWebpackPublicPath()` must run before `import('./bootstrap')` |

---

## Happy Paths

### 1. Subpath Deep-Link Routing & Memoized Context Snapshot

```tsx
// examples/react-webpack/src/bootstrap.tsx
const basename = getReactRouterBasename();
// Root '/' -> basename === ''
// Preview '/previews/pr-142/items/99' -> basename === '/previews/pr-142'

<RuntimeBasePathProvider>
  <BrowserRouter basename={basename}>
    <App />
  </BrowserRouter>
</RuntimeBasePathProvider>
```

### 2. `<StaticImg>` Asset Normalization Across All Mounts

| JSX Input | Root `/` Output | Preview `/previews/pr-142/` Output | Packaged `file://` Output |
| :--- | :--- | :--- | :--- |
| `<StaticImg src="/images/logo.svg" />` | `/images/logo.svg` | `/previews/pr-142/images/logo.svg` | `./images/logo.svg` |
| `<StaticImg src="https://cdn.example/a.png" />` | `https://cdn.example/a.png` | `https://cdn.example/a.png` | `https://cdn.example/a.png` |
| `<StaticImg src="data:image/svg+xml,..." />` | `data:image/svg+xml,...` | `data:image/svg+xml,...` | `data:image/svg+xml,...` |

---

## Sad Paths & Guardrails

### 1. Hoisted Static Imports Before `setWebpackPublicPath()`

> [!WARNING]
> Writing `import { App } from './App'` at the top of `src/index.ts` alongside `setWebpackPublicPath()` causes ES module hoisting to evaluate `App` and its lazy chunk references **before** `__webpack_public_path__` is assigned. Always keep `src/index.ts` limited to `setWebpackPublicPath(); void import('./bootstrap');`.

### 2. Calling `useRuntimeBasePath()` Outside `RuntimeBasePathProvider`

Instead of throwing a null-context runtime crash in isolated component tests or Storybook stories, `RuntimeBasePathContext` initializes with a safe `getRuntimeBasePathSnapshot()` default so `<StaticImg>` and `useRuntimeBasePath()` still resolve cleanly.

---

## Interactive Local Runbook

<details>
<summary><b>Build & test the React starter against the local CloudFront edge simulator</b></summary>

```bash
# Typecheck & build the React adapter and starter app
npm run build --workspace=@build-once-spa/react
npm run build --workspace=@build-once-spa/example-react-webpack

# Mount the compiled React dist/ on the local edge server (both / and /previews/pr-142/)
node tools/local-edge-server/server.ts --dist examples/react-webpack/dist
# Open http://127.0.0.1:4173/ and http://127.0.0.1:4173/previews/pr-142/items/99
```

</details>
