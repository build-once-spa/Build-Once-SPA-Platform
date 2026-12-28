# @build-once-spa/contracts

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- bff88cb: - Add `lint.structure.granularImports` AST enforcement (`prefer-subpath-import`, `no-namespace-import`, `no-wildcard-reexport`, `strict-type-only-imports`, and `no-self-barrel-import`) with lightweight config isolation and `package.json#exports` caching (#451).
  - Introduce Tier-1 zero-dependency `@build-once-spa/contracts` (`EnvTier`, `LoggerLike`, `EventBus`, `ReactiveStore`, `Signal`, `PluginRegistry`, `TelemetryEnvelope`) across `.` and `./env`, `./logging`, `./events`, `./state`, `./plugins`, `./telemetry` subpaths.
  - Standardize default `build-once-delivery` workflow name to `CI` across platform CI and `repo sync` future-repo templates (#452).
