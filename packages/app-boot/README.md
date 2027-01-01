<div align="center">

# `@build-once-spa/app-boot`

**Zero-dependency, SSR-safe deterministic 7-phase SPA boot pipeline with typed context passing, LIFO disposal, and structured boot tracing.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Runtime Dependencies: 0](https://img.shields.io/badge/Runtime%20Dependencies-0-22c55e.svg)](#quickstart)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Boot Phases →**](#boot-phases) · [**API Contract →**](#api-contract) · [**Platform Root ↗**](../../README.md)

</div>

> [!IMPORTANT]
> Zero runtime dependencies (`sideEffects: false`) and SSR/Node-safe by default (`typeof document !== 'undefined'` guard with injectable `pageHideTarget`).

---

## Problem Solved

1. **Ad-hoc SPA startup ordering:** Moving environment resolution, base-path setup, service initialization, DOM mounting, route preloading, and app start into an explicit 7-phase pipeline eliminates race conditions.
2. **Leaked listeners & timers on failed boot or tab close:** `onDispose(fn)` registers cleanup callbacks in a LIFO stack wired to `pagehide` in browser environments, `handle.dispose()` for explicit teardown, and automatic rollback if a boot phase throws.
3. **Opaque startup timing:** Every phase emits a structured `BootTraceEntry` (`phase`, `status`, `durationMs`, `detail?`) via `handle.getBootTrace()` and `onPhase`.

---

## Quickstart

```bash
npm install @build-once-spa/app-boot
```

```ts
import { createSpaBootPipeline } from '@build-once-spa/app-boot';

const pipeline = createSpaBootPipeline({
  env: () => ({ apiBase: '/api' }),
  prepare: ({ env }) => ({ endpoint: `${env.apiBase}/v1` }),
  services: ({ prepared, onDispose }) => {
    const controller = new AbortController();
    onDispose(() => controller.abort());
    return { endpoint: prepared.endpoint, signal: controller.signal };
  },
  mount: ({ services }) => ({ mountedAt: services.endpoint }),
  preloadRoute: async () => {
    // optional route chunk preload
  },
  start: ({ mounted }) => {
    console.log('Booted:', mounted.mountedAt);
  },
});

const handle = await pipeline.boot();
console.log(handle.getBootTrace());
await handle.dispose();
```

---

## Boot Phases

```mermaid
flowchart LR
    A["1. env"] --> B["2. prepare"]
    B --> C["3. services"]
    C --> D["4. mount"]
    D --> E["5. preloadRoute"]
    E --> F["6. start"]
    F --> G["7. dispose (LIFO)"]
```

- Omitted phases are recorded with `status: 'skipped'` and `durationMs: 0`.
- If any phase throws, already-registered `onDispose` callbacks run in LIFO order, the failing phase is recorded with `status: 'error'` and `detail`, and the original error is rethrown.

---

## API Contract

| Export | Kind | Description |
| :--- | :--- | :--- |
| `createSpaBootPipeline(options?)` | Function | Creates a `SpaBootPipeline` with `boot()`, `getBootTrace()`, and `dispose()`. |
| `BOOT_PHASES` | Constant | Readonly tuple of the 7 canonical phases (`env`, `prepare`, `services`, `mount`, `preloadRoute`, `start`, `dispose`). |
| `BootDisposable` | Type | Resource with `.dispose()` or `.unmount()`, auto-tracked in LIFO order via `ctx.track(resource)` / `handle.track(resource)`. |
| `BootTraceEntry` | Type | `{ phase, status: 'ok' \| 'skipped' \| 'error', durationMs, detail? }`. |
| `SpaBootHandle` | Type | Returned by `boot()`: `{ env, prepared, services, mounted, onDispose, track, getBootTrace, isDisposed, dispose }`. |
| `PageHideTargetLike` | Type | Structural `{ addEventListener, removeEventListener }` target for browser/test `pagehide` wiring. |
| `createRouteViewIndex(routes)` | Function | Builds a first-wins `ReadonlyMap<view, route>` index for O(1) initial-route lookup. |
| `preloadInitialRoute(options)` | Function | Resolves `router.resolveCurrent()`, matches via `routeIndex` or `resolveFallback`, and runs `preload` + `onPreload`. |
| `resolveTargetDocument(getter?, env?)` | Function | SSR-safe `Document \| null` resolver calling `getter(env)` or falling back to global `document`. |
| `pickBootPassthroughOptions(options)` | Function | Forwards `env`, `start`, `dispose`, `onPhase`, `pageHideTarget`, and `now` for framework boot presets. |
| `composePrepareSteps(...steps)` | Function | Composes optional prepare callbacks into a single sequential async step. |

---

## Where to Go Next

- [`@build-once-spa/contracts`](../contracts/README.md) — Shared structural contracts
- [`@build-once-spa/client-router`](../client-router/README.md) — Shared SPA browser router
- [← Platform Monorepo Hub](../../README.md)
