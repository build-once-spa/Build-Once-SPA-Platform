<div align="center">

# `@build-once-spa/contracts`

**Zero-runtime-dependency, pure TypeScript structural contracts for environment tiers, logging, event buses, reactive state, plugin registries, and telemetry envelopes.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Runtime Dependencies: 0](https://img.shields.io/badge/Runtime%20Dependencies-0-22c55e.svg)](#subpaths--data-contracts)
[![Targets: ES2022](https://img.shields.io/badge/Target-ES2022-0ea5e9.svg)](#subpaths--data-contracts)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Subpaths & Data Contracts →**](#subpaths--data-contracts) · [**Platform Root ↗**](../../README.md)

</div>

> [!IMPORTANT]
> Tier-1 pure TypeScript contract package (`sideEffects: false`, `0` runtime dependencies). Always prefer `import type` from the narrowest subpath (`@build-once-spa/contracts/env`, `./logging`, `./events`, `./state`, `./plugins`, `./telemetry`) so downstream bundles incur `0 B` runtime dependency edges.

---

## Problem Solved

1. **Cross-package structural coupling:** adapters, routers, and client packages needed shared `EventBus`, `LoggerLike`, `ReactiveStore`, `Signal`, `PluginRegistry`, and `TelemetryEnvelope` shapes without pulling concrete runtime implementations into dependency graphs.
2. **Zero-byte type boundaries:** strict `import type` + subpath `exports` guarantees zero runtime bundle impact and fast incremental `tsc` builds across platform and browser repos.

---

## Quickstart

```bash
npm install @build-once-spa/contracts
```

```ts
import type { EnvTier } from '@build-once-spa/contracts/env';
import type { EventBus } from '@build-once-spa/contracts/events';
import type { LoggerLike } from '@build-once-spa/contracts/logging';
import type { PluginRegistry } from '@build-once-spa/contracts/plugins';
import type { ReactiveStore, Signal } from '@build-once-spa/contracts/state';
import type { TelemetryEnvelope } from '@build-once-spa/contracts/telemetry';
```

---

## Subpaths & Data Contracts

| Subpath | Primary Exports | Structural Purpose |
| :--- | :--- | :--- |
| `@build-once-spa/contracts` (`.`) | Re-exports all subpath types | Convenience type barrel when multiple contracts are needed together. |
| `@build-once-spa/contracts/env` | `EnvTier`, `EnvDescriptor`, `EnvReader` | Runtime tier classification (`development \| staging \| production \| test`), environment metadata, and decoupled env lookup. |
| `@build-once-spa/contracts/logging` | `LogLevel`, `LogFields`, `LoggerLike` | Structured logger contract (`debug`, `info`, `warn`, `error`, optional `child`). |
| `@build-once-spa/contracts/events` | `EventUnsubscribe`, `EventHandler`, `EventBus` | Typed event bus contract structurally compatible with router and browser event emitters. |
| `@build-once-spa/contracts/state` | `StateUnsubscribe`, `StateListener`, `Signal`, `ReactiveStore` | Reactive signal and store snapshot/selector contracts without framework lock-in. |
| `@build-once-spa/contracts/plugins` | `PluginContext`, `PluginLifecycle`, `PluginRegistry` | Lifecycle plugin registration, lookup, setup, and teardown contracts. |
| `@build-once-spa/contracts/telemetry` | `TelemetrySeverity`, `TelemetryAttributes`, `TelemetryEnvelope`, `TelemetrySink` | Versioned vendor-neutral telemetry payload envelope and sink contract. |

---

## Where to Go Next

- [Governance Config Contract →](../../docs/reference/governance-config-contract.md)
- [`@build-once-spa/client-router`](../client-router/README.md) — Shared SPA router consuming structural event-bus contracts
- [← Platform Monorepo Hub](../../README.md)
