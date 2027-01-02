# @build-once-spa/contracts

## 0.10.0

### Minor Changes

- 0bb886f: Add frozen shared primitive contracts (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) with derived types, runtime guards, subpath exports, and unit tests (`Closes #860`).

## 0.9.0

### Minor Changes

- 1ec20af: Add frozen `HTTP_STATUS` constants to `@build-once-spa/contracts`, replace inline status literals across governance CLI controllers, and exclude test/fixture/mock directories while classifying declarative configs and frozen catalogs as `STRUCTURAL_OR_SSOT` in `literalCensus`.

## 0.8.0

### Minor Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.

## 0.7.0

### Minor Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).

## 0.6.0

### Minor Changes

- e2240f9: Lift CLI response/output-format contracts (`@build-once-spa/contracts/cli`) and closed-world `deploy-cli` config enums with frozen `as const` objects and 1-line runtime type guards (`RFC-001 §6.7`).

## 0.5.0

### Minor Changes

- 395ba2b: Add 1-line closed-world enum guard and parser helpers (`@build-once-spa/contracts`), extend `checkStrictTsConfig` to block strict flag downgrades in `tsconfig.test.json` and workspace tsconfigs, fail closed on unjustified `allowedCastFiles`/`allowedDirs` additions and omitted `--base` with `--body-file` in `check-changeset`, and enable `exactOptionalPropertyTypes` across `tsconfig.test.json` and `@build-once-spa/cdk-spa-preview`.

## 0.4.0

### Minor Changes

- 7836414: Bump `@build-once-spa/contracts` to include subpath exports (`./governance`, `./hydration`, `./span`, `./loading`), update `@build-once-spa/governance` to require `@build-once-spa/contracts@^0.3.0`, and add a mechanical workspace subpath-exports and dependency-range guard in `@build-once-spa/governance`.

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- bff88cb: - Add `lint.structure.granularImports` AST enforcement (`prefer-subpath-import`, `no-namespace-import`, `no-wildcard-reexport`, `strict-type-only-imports`, and `no-self-barrel-import`) with lightweight config isolation and `package.json#exports` caching (#451).
  - Introduce Tier-1 zero-dependency `@build-once-spa/contracts` (`EnvTier`, `LoggerLike`, `EventBus`, `ReactiveStore`, `Signal`, `PluginRegistry`, `TelemetryEnvelope`) across `.` and `./env`, `./logging`, `./events`, `./state`, `./plugins`, `./telemetry` subpaths.
  - Standardize default `build-once-delivery` workflow name to `CI` across platform CI and `repo sync` future-repo templates (#452).
