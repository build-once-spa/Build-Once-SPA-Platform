<div align="center">

# `@build-once-spa/vue` — Visual Walkthrough & Demo

**Vue 3 plugin, `useRuntimeBasePath()` composable, `$assetUrl`/`$basePath` template helpers & Vue Router history base**

[![Package README](https://img.shields.io/badge/Docs-Package%20README-0ea5e9.svg)](./README.md)
[![Platform Demo](https://img.shields.io/badge/Platform-Full%20DEMO.md-6366f1.svg)](../../DEMO.md)
[![Vue >= 3.3](https://img.shields.io/badge/Vue-%3E%3D3.3.0-4FC08D.svg?logo=vue.js&logoColor=white)](https://vuejs.org/)

[<kbd>&nbsp;Package README&nbsp;</kbd>](./README.md) [<kbd>&nbsp;Happy Paths&nbsp;</kbd>](#happy-paths) [<kbd>&nbsp;Sad Paths & Guardrails&nbsp;</kbd>](#sad-paths--guardrails) [<kbd>&nbsp;Interactive Runbook&nbsp;</kbd>](#interactive-local-runbook) [<kbd>&nbsp;Full Platform Demo&nbsp;</kbd>](../../DEMO.md)

</div>

> [!TIP]
> Pair this walkthrough with the runnable starter in [`examples/vue-webpack`](../../examples/vue-webpack) to verify Vue 3 + Vue Router 4 running on `/` and `/previews/pr-142/` from a single compiled bundle.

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
| **Vue Router History Mode on Subpaths** | `getVueRouterBase()` | Feeds `createWebHistory(getVueRouterBase())` (`""` on `/`, `"/previews/pr-142"` on previews) |
| **Plugin Installation & Global Helpers** | `createRuntimeBasePathPlugin()` | Provides `RUNTIME_BASE_PATH_KEY` and binds `$basePath` + `$assetUrl` on `globalProperties` |
| **Composition API Usage** | `useRuntimeBasePath()` | Returns `{ basePath, publicPath, routerBasename, isPackagedApp, assetUrl, redirectUrl }` |
| **Standalone Composable Fallback** | `useRuntimeBasePath({ override })` | Falls back cleanly to a live snapshot if called outside `app.use(...)` (e.g., unit tests) |

---

## Happy Paths

### 1. Single-Bundle Vue Router + Global Template Helpers

```ts
// examples/vue-webpack/src/bootstrap.ts
const router = createRouter({
  history: createWebHistory(getVueRouterBase()),
  routes,
});

const app = createApp(App);
app.use(createRuntimeBasePathPlugin());
app.use(router);
app.mount('#app');
```

| Template Expression | Root `/` | Preview `/previews/pr-142/` | Packaged `file://` |
| :--- | :--- | :--- | :--- |
| `$assetUrl('/images/logo.svg')` | `/images/logo.svg` | `/previews/pr-142/images/logo.svg` | `./images/logo.svg` |
| `$basePath` | `/` | `/previews/pr-142` | `/` |
| `redirectUrl('/login')` | `/login` | `/previews/pr-142/login` | `#/login` |

---

## Sad Paths & Guardrails

### 1. Missing Plugin Installation in Isolated Component Tests

> [!NOTE]
> Calling `useRuntimeBasePath()` inside a Vitest/Vue Test Utils mount without registering `createRuntimeBasePathPlugin()` does **not** return `undefined`—it automatically computes a fresh snapshot using optional `fallbackOptions`.

### 2. Double-Prefixing Prevention

Calling `$assetUrl('/previews/pr-142/images/logo.svg')` when `basePath` is already `'/previews/pr-142'` is **idempotent**—it returns `'/previews/pr-142/images/logo.svg'` instead of `'/previews/pr-142/previews/pr-142/images/logo.svg'`.

---

## Interactive Local Runbook

<details>
<summary><b>Build & test the Vue 3 starter against the local CloudFront edge simulator</b></summary>

```bash
# Typecheck & build the Vue adapter and starter app
npm run build --workspace=@build-once-spa/vue
npm run build --workspace=@build-once-spa/example-vue-webpack

# Mount the compiled Vue dist/ on the local edge server
node tools/local-edge-server/server.ts --dist examples/vue-webpack/dist
# Open http://127.0.0.1:4173/ and http://127.0.0.1:4173/previews/pr-142/items/99
```

</details>
