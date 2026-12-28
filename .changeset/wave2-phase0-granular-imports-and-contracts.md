---
"@build-once-spa/governance": minor
"@build-once-spa/contracts": minor
---

- Add `lint.structure.granularImports` AST enforcement (`prefer-subpath-import`, `no-namespace-import`, `no-wildcard-reexport`, `strict-type-only-imports`, and `no-self-barrel-import`) with lightweight config isolation and `package.json#exports` caching (#451).
- Introduce Tier-1 zero-dependency `@build-once-spa/contracts` (`EnvTier`, `LoggerLike`, `EventBus`, `ReactiveStore`, `Signal`, `PluginRegistry`, `TelemetryEnvelope`) across `.` and `./env`, `./logging`, `./events`, `./state`, `./plugins`, `./telemetry` subpaths.
- Standardize default `build-once-delivery` workflow name to `CI` across platform CI and `repo sync` future-repo templates (#452).
