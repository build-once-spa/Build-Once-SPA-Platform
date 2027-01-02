# @build-once-spa/cdk-spa-preview

## 0.3.7

### Patch Changes

- 538dc2e: Convert finite string-literal unions in leaf and runtime packages to frozen One-Way SSOT domain objects (`RFC-001 §6.7.9` Pass 2).
- Updated dependencies [0bb886f]
  - @build-once-spa/contracts@0.10.0

## 0.3.6

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0

## 0.3.5

### Patch Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
- Updated dependencies [55574ce]
  - @build-once-spa/contracts@0.8.0

## 0.3.4

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/contracts@0.7.0

## 0.3.3

### Patch Changes

- f3d8040: Consolidate Phase-4 config defaults (`AGENTIC_DEFAULTS`, `LLM_DEFAULTS`, `CANARY_DEFAULTS`) and extract router target labels into typed `targetCopy.ts` (`TARGET_LABEL_KEY`, `isTargetLabelKey`, `DEFAULT_TARGET_LABELS`, `resolveTargetLabel`).

## 0.3.2

### Patch Changes

- 1ac0c1b: Sync pinned RFC manifest to v2.87 and lift repeated string discriminants in Vite adapter and CDK SPA preview into frozen enums with derived union types and runtime type guards.

## 0.3.1

### Patch Changes

- 395ba2b: Add 1-line closed-world enum guard and parser helpers (`@build-once-spa/contracts`), extend `checkStrictTsConfig` to block strict flag downgrades in `tsconfig.test.json` and workspace tsconfigs, fail closed on unjustified `allowedCastFiles`/`allowedDirs` additions and omitted `--base` with `--body-file` in `check-changeset`, and enable `exactOptionalPropertyTypes` across `tsconfig.test.json` and `@build-once-spa/cdk-spa-preview`.

## 0.3.0

### Minor Changes

- f0c496f: Add `cdk-security-defaults` (`resolveSecurityDefaults`, `createSecurityResponseHeadersPolicy`, `CdkSecurityDefaultsError`) and attach default CloudFront security response headers (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) to `BuildOnceSpaConstruct` with `enableSecurityHeaders: false` opt-out.

## 0.2.2

### Patch Changes

- 812d7b5: Harden sub-path edge-case corpus (`cspNonce` injection, `manifest.webmanifest` with `crossorigin="use-credentials"`, nested `/pr-42/app/` and trailing-slash normalization) and add 5-minute Vite/React/Vue and GitHub Actions S3+CloudFront ephemeral preview recipes with verified package footprint benchmarks.

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- 8207184: **What Changed & Why It Matters:** Added schema-versioned (`1.0.0`) environment config validation, allowlist resolution, secret-leak scanning, and HMAC-SHA256 overlay signing/verification (`configSecretsLoader` / `configOverlaySigner` + `build-once-spa config validate|resolve`) to `@build-once-spa/deploy-cli`, paired with pure CDK signed runtime-config overlay artifact emission (`runtimeConfigOverlay`) in `@build-once-spa/cdk-spa-preview`.
  
  - Closes `#393`.

## 0.1.3

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.

## 0.1.2

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
