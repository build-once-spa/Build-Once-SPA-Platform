<div align="center">

# `@build-once-spa/npm-publisher`

**Registry-injectable, idempotent, topological npm package publisher, secret-free `.npmrc` renderer, OIDC provenance executor, and consumer dependency-sync CLI & library.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-339933.svg?logo=node.js&logoColor=white)](../../.nvmrc)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-22c55e.svg)](#quickstart)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**Precedence & Registries →**](#configuration-precedence--supported-registries) · [**Full Data Contract →**](#configuration--data-contract) · [**CLI Reference & Exit Codes →**](#cli-commands-flags--exit-codes) · [**Adapter Contracts →**](#adapter--di-contracts) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md)

</div>

> [!NOTE]
> Works identically with **npmjs**, **GitHub Packages**, **Verdaccio**, **JFrog Artifactory**, **AWS CodeArtifact**, or any HTTP/HTTPS npm-compatible registry—both via `build-once-spa-publish` and as a typed ESM library.

---

## Problem Solved

1. **Hardcoded Registry URLs & Secret Leaks in `.npmrc`:** Hardcoding `registry.npmjs.org` or writing raw tokens to `.npmrc` breaks multi-registry mirroring (GitHub Packages, CodeArtifact, Artifactory, Verdaccio) and risks credential leaks.
2. **Out-of-Order Multi-Package Publishing:** Publishing granular workspace packages alphabetically or in parallel fails when a dependent package references an unpublished internal dependency.
3. **Non-Idempotent CI Retries:** Raw `npm publish` exits non-zero when a version already exists, breaking retries midway through a multi-package release.
4. **Leaked `file:` Workspace Dependencies:** Publishing local `file:../pkg` specs breaks external installs unless rewritten to semver ranges first.
5. **Consumer Repo Registry Drift:** Downstream consumers must generate scoped `.npmrc` files, pin matching versions, and verify registry availability before installing.

---

## Quickstart

```bash
npm install --save-dev @build-once-spa/npm-publisher
npx build-once-spa-publish help
```

```bash
# 1. Offline validation + topological ordering (no network calls)
npx build-once-spa-publish plan --packages-dir packages --scope @build-once-spa --skip-registry-check

# 2. Live idempotent topological publish (skips versions already present on the registry)
NPM_TOKEN="$MY_TOKEN" npx build-once-spa-publish publish \
  --packages-dir packages \
  --registry https://registry.npmjs.org/ \
  --scope @build-once-spa \
  --provenance

# 3. Render a secret-free scoped .npmrc for consumer repos
npx build-once-spa-publish render-npmrc \
  --registry https://npm.pkg.github.com/ \
  --scope @openclient \
  --auth-token-env GITHUB_TOKEN > .npmrc
```

---

## Configuration Precedence & Supported Registries

`createRegistryConfig(options)` resolves every registry field deterministically (higher layers override lower layers):

1. **CLI flags / Explicit `options` arguments** (`--registry`, `--scope`, `--tag`, `--access`, `--auth-token-env`, `--provenance`)
2. **Environment variables** (`NPM_REGISTRY_URL`, `NPM_PUBLISH_SCOPE`, `NPM_PUBLISH_TAG` — read from `options.env ?? process.env`)
3. **Built-in defaults** (`registryUrl: 'https://registry.npmjs.org/'`, `scope: null`, `authTokenEnv: 'NPM_TOKEN'`, `access: 'public'`, `tag: 'latest'`, `provenance: false`)

| Target Registry | `--registry` / `NPM_REGISTRY_URL` Example | Typical `--auth-token-env` | Typical `--access` |
| :--- | :--- | :--- | :--- |
| **Public npmjs** | `https://registry.npmjs.org/` | `NPM_TOKEN` *(or OIDC `--provenance` with no token)* | `public` |
| **GitHub Packages** | `https://npm.pkg.github.com/` | `GITHUB_TOKEN` | `public` or `restricted` |
| **Local Verdaccio** | `http://127.0.0.1:4873/` | `NPM_TOKEN` | `public` |
| **JFrog Artifactory** | `https://artifactory.example.com/artifactory/api/npm/npm-local/` | `ARTIFACTORY_NPM_TOKEN` | `restricted` |
| **AWS CodeArtifact** | `https://my-domain-123456.d.codeartifact.us-east-1.amazonaws.com/npm/my-repo/` | `CODEARTIFACT_AUTH_TOKEN` | `restricted` |

> [!IMPORTANT]
> **OIDC & Secret-Hygiene Invariants:** `renderNpmrc()` never writes raw secrets—it emits `${<authTokenEnv>}` placeholders (`//host/path/:_authToken=${NPM_TOKEN}`). In `executePublishPlan()`, when `provenance: true` and `env[authTokenEnv]` is unset, no temporary `.npmrc` is written so npm Trusted Publishing (OIDC) authenticates natively. Temporary `.npmrc` directories are always deleted in a `finally` block.

---

## Configuration & Data Contract

All TypeScript interfaces (including `DiscoveredPackage` and `topologicalSortPackages`; see [Topology & Publish-Graph Contracts](../../docs/reference/topology-and-placement-contracts.md)) are exported from `@build-once-spa/npm-publisher` (`src/types.ts`, `src/publishPlanner.ts`, `src/publishExecutor.ts`, `src/consumerIntegration.ts`).

### `CreateRegistryConfigOptions` → `NpmRegistryConfig`

| Field | Type | Default | Env Fallback | Valid Values / Normalization |
| :--- | :--- | :--- | :--- | :--- |
| `registryUrl` | `string \| undefined` | `'https://registry.npmjs.org/'` | `NPM_REGISTRY_URL` | Must be `http:` or `https:` URL (throws `TypeError` otherwise); auto-appends trailing `/`. |
| `scope` | `string \| null \| undefined` | `null` | `NPM_PUBLISH_SCOPE` | Auto-prefixed with `@` if missing; empty/whitespace normalizes to `null`. |
| `authTokenEnv` | `string \| undefined` | `'NPM_TOKEN'` | — | Non-empty environment variable name referenced in `.npmrc`. |
| `access` | `'public' \| 'restricted' \| undefined` | `'public'` | — | `'restricted'` if explicitly set; otherwise `'public'`. |
| `tag` | `string \| undefined` | `'latest'` | `NPM_PUBLISH_TAG` | Non-empty npm dist-tag (`latest`, `next`, `canary`). |
| `provenance` | `boolean \| undefined` | `false` | — | Coerced via `Boolean(...)`; appends `--provenance` to `npm publish`. |
| `env` | `Readonly<Record<string, string \| undefined>>` | `process.env` | — | Injectable env map for deterministic tests. |

### `BuildPublishPlanOptions` (extends `CreateRegistryConfigOptions`)

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `packagesDir` | `string` | Yes | — | Single package directory (containing `package.json`) or parent folder of workspace package directories (`"private": true` packages are skipped). |
| `skipRegistryCheck` | `boolean \| undefined` | No | `false` | When `true`, skips HTTP registry lookups (`checkPackageVersionExists`) and marks all valid packages as `action: 'publish'`. |
| `fetchImpl` | `FetchLike \| undefined` | No | `globalThis.fetch` | Injectable HTTP client for registry metadata queries (`GET <registryUrl><encodedName>`). |
| `authToken` | `string \| null \| undefined` | No | `undefined` | Optional Bearer token sent in `Authorization: Bearer <token>` during version lookups. |

### `ExecutePublishPlanOptions`

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `dryRun` | `boolean \| undefined` | `false` | Appends `--dry-run` to `npm publish` and reports successful entries with `status: 'dry-run'`. |
| `runner` | `CommandRunner \| undefined` | `defaultCommandRunner` (`execFile`) | Injectable subprocess runner for unit tests. |
| `env` | `Record<string, string \| undefined> \| undefined` | `process.env` | Environment passed to `npm publish` and checked for `env[plan.registry.authTokenEnv]`. |

### `SyncConsumerDependenciesOptions` (extends `CreateRegistryConfigOptions`)

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `packages` | `ReadonlyArray<{ name: string; version: string; localPath?: string }>` | Yes | — | Target packages to pin in consumer `package.json`. |
| `mode` | `'registry' \| 'local-file' \| undefined` | No | `'registry'` | `'local-file'` emits `file:<localPath>` when `localPath` is provided; `'registry'` emits `<rangePrefix><version>`. |
| `verifyOnRegistry` | `boolean \| undefined` | No | `false` | Queries `checkPackageVersionExists()` in `'registry'` mode; missing versions populate `missingOnRegistry` and set `ok: false`. |
| `rangePrefix` | `'^' \| '~' \| '' \| undefined` | No | `'^'` | Semver range prefix prepended to `pkg.version` in `'registry'` mode. |
| `fetchImpl` | `FetchLike \| undefined` | No | `globalThis.fetch` | Injectable HTTP client used when `verifyOnRegistry: true`. |
| `authToken` | `string \| null \| undefined` | No | `undefined` | Optional Bearer token for private registry lookups. |

### Validation & Failure Modes

| Function / Stage | Condition | Behavior / Error |
| :--- | :--- | :--- |
| `normalizeRegistryUrl` | Non-`http:` / non-`https:` or malformed URL | Throws `TypeError`. |
| `topologicalSortPackages` | Cyclic internal dependencies | Throws `Error` identifying the cycle. |
| `validatePackageForPublish` | Missing `name`, invalid semver (`/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/`), missing `license`, missing both `main` and `exports`, or missing built `main`/`types` files on disk | Records entry with `action: 'invalid'` and `validationErrors[]`; `plan.ok` becomes `false` (CLI `plan` returns `422`). |
| `checkPackageVersionExists` | HTTP `404` | Returns `{ exists: false, status: 404 }` (treats package as unpublished). |
| `checkPackageVersionExists` | Non-`404` HTTP error (`401`, `403`, `5xx`) | Throws `Error('Registry lookup failed for ...: HTTP <status>')`. |
| `executePublishPlan` | `plan.ok === false` | Refuses to run `npm publish`; returns `ok: false` immediately. |
| `executePublishPlan` | Any `npm publish` returns non-zero | Stops fail-fast on first failed package (`break`), cleans up temp `.npmrc`, returns `ok: false`. |

---

## Publish Policy Profiles & Prerelease Channels (`schemaVersion: 1.0.0`)

`resolvePublishPolicyProfile(input, env)` and `buildPublishPlan({ profile, channel, ... })` provide deterministic, schema-validated release channels without breaking legacy callers (when `--profile` / `--channel` are omitted, legacy behavior is unchanged).

| Channel (`--channel`) | Prerelease Suffix (`--profile prerelease`) | Default Dist-Tag (`release` / `prerelease`) | Default Provenance | Signature Policy |
| :--- | :--- | :--- | :--- | :--- |
| `dev` | `-alpha.<id>` (default `0`) | `dev` / `dev` | `never` | `none` |
| `stg` | `-beta.<id>` (default `0`) | `stg` / `stg` | `auto` | `optional` |
| `prd` | `-rc.<id>` (default `0`) | `latest` / `rc` | `always` | `required` (non-dry-run) |

- **Precedence:** Explicit CLI flags / `options` > environment (`NPM_PUBLISH_PROFILE`, `NPM_PUBLISH_CHANNEL`, `NPM_PUBLISH_PRERELEASE_ID`, `NPM_PUBLISH_FORCE_LATEST`, `NPM_PUBLISH_SIGNATURE_KEY`) > channel defaults.
- **Latest-Tag Protection:** Prereleases targeting `--tag latest` and releases that would overwrite/downgrade an existing `dist-tags.latest` are blocked (`422` / `LATEST_TAG_PROTECTED`) unless `--force-latest` is passed.
- **Examples & Rollback:**
  - Dry-run staging prerelease: `build-once-spa-publish publish --packages-dir packages --profile prerelease --channel stg --prerelease-id 12 --dry-run`
  - Rollback / opt-out: omit `--profile` and `--channel` (or unset `NPM_PUBLISH_PROFILE` / `NPM_PUBLISH_CHANNEL`) to use legacy `createRegistryConfig` behavior.

---

## CLI Commands, Flags & Exit Codes

Binary: `build-once-spa-publish <command> [flags]`. Process exits `0` when `response.ok === true`, or `1` when `response.ok === false` or an uncaught error occurs.

| Command | Accepted Flags | Envelope Codes (`body.code` / `body.type`) |
| :--- | :--- | :--- |
| `plan` | `--packages-dir <dir>` *(default `.`)*, `--registry <url>`, `--scope <@scope>`, `--tag <dist-tag>`, `--profile <release\|prerelease>`, `--channel <dev\|stg\|prd>`, `--prerelease-id <id>`, `--force-latest`, `--require-signature`, `--access <public\|restricted>`, `--auth-token-env <NAME>`, `--provenance`, `--skip-registry-check` | `200` (`PUBLISH_PLAN_READY`), `422` (`PUBLISH_PLAN_INVALID` / policy error code) |
| `publish` | Same flags as `plan`, plus `--dry-run` | `200` (`PUBLISH_COMPLETED`), `500` (`PUBLISH_FAILED`) |
| `boundary-lint` | `--packages-dir <dir>` *(default `.`)*, `--no-tarball`, `--allow-source-maps`, `--cache <dir>` | `200` (`BOUNDARY_LINT_PASSED`), `422` (`BOUNDARY_LINT_FAILED`) |
| `api-diff` | `--before <dts>`, `--after <dts>`, `--package-name <name>`, `--fail-on-breaking` | `200` (`API_SURFACE_DIFF`), `422` (`API_SURFACE_BREAKING`), `400` (`INVALID_CLI_ARGS`) |
| `check-semver` | `--before <dts>`, `--after <dts>`, `--base-version <semver>`, `--proposed-version <semver>`, `--package-dir <dir>`, `--waiver <reason>` | `200` (`SEMVER_COMPLIANCE_PASSED`), `422` (`SEMVER_COMPLIANCE_FAILED`), `400` (`INVALID_CLI_ARGS`) |
| `render-npmrc` | `--registry <url>`, `--scope <@scope>`, `--auth-token-env <NAME>` | `200` (`NPMRC_RENDERED`, outputs raw `.npmrc` text) |
| `help` / `--help` | *(none)* | `200` (`CLI_HELP`, outputs usage text); unknown command → `400` (`UNKNOWN_COMMAND`, exit `1`) |

---

## Adapter & DI Contracts

```ts
export type CommandRunner = (
  command: string,
  args: ReadonlyArray<string>,
  options: { cwd: string; env: Record<string, string | undefined> },
) => Promise<CommandRunnerResult>;

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;
```

### Reusable GitHub Actions Workflow

Adopt injectable-registry topological publishing via [`../../.github/workflows/reusable-npm-publish.yml`](../../.github/workflows/reusable-npm-publish.yml):

```yaml
jobs:
  publish:
    uses: build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-npm-publish.yml@main
    with:
      registry-url: https://registry.npmjs.org/
      scope: '@openclient'
      packages-dir: packages
      build-command: npm run build
      dry-run: true
    secrets:
      NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
```

---

## Where to Go Next

- [API Surface Diffing & SemVer Compliance (`docs/api-surface-diffing.md`) →](./docs/api-surface-diffing.md)
- [Package Walkthrough (`DEMO.md`) →](./DEMO.md)
- [`@build-once-spa/cdk-spa-preview`](../cdk-spa-preview/README.md#codeartifactregistryconstructprops) — IaC-managed private AWS CodeArtifact registry construct
- [`@build-once-spa/governance`](../governance/README.md) — Publish-safety secret scanning & PR policies
- [← Platform Monorepo Hub](../../README.md)
