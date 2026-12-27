---
name: npm-package-publish
description: >-
  Guides preparing, validating, topologically publishing, and consuming granular
  npm packages using @build-once-spa/npm-publisher with any injectable npm
  registry (npmjs, GitHub Packages, Verdaccio, Artifactory, AWS CodeArtifact).
  Use when adding publishable packages, configuring registries, or syncing
  composer dependencies.
---

# Injectable-Registry npm Package Publishing (`@build-once-spa/npm-publisher`)

## 1. Architecture & Delegation Rule

Never hand-roll `.npmrc` token strings, topological publish loops, or registry existence checks inside consumer repos. Delegate strictly to **`@build-once-spa/npm-publisher`** (`build-once-spa-platform/packages/npm-publisher`):
- **CLI binary:** `build-once-spa-publish` (`plan`, `publish`, `render-npmrc`)
- **Programmatic API:** `createRegistryConfig`, `renderNpmrc`, `discoverPublishablePackages`, `topologicalSortPackages`, `buildPublishPlan`, `executePublishPlan`, `rewriteFileDepsForPublish`, `syncConsumerPackageDependencies`
- **Reusable GitHub Actions workflow:** `build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-npm-publish.yml@main`

## 2. Injectable Registry Configuration

Pass the registry via `--registry <url>` or `NPM_REGISTRY_URL` (never hardcode tokens in files or logs):

```bash
# Plan all 14 @openclient/* component packages against a custom registry
NPM_REGISTRY_URL=https://npm.pkg.github.com/ \
  npm --prefix shared-browser-client-components run publish:plan

# Dry-run topological publish (core/dom-utils -> atoms/platform/backend -> media/families -> components -> umbrella)
NPM_REGISTRY_URL=http://127.0.0.1:4873/ \
  npm --prefix shared-browser-client-components run publish:dry-run

# Render a secret-free scoped .npmrc for composer consumption
NPM_REGISTRY_URL=https://npm.pkg.github.com/ \
  npm --prefix best-media-software-system-ever run registry:npmrc
```

## 3. Adding or Modifying a Publishable `@openclient/*` Package

1. Register the package in `shared-browser-client-components/src/packaging/packageSpecs.ts` (keep `<= 150 LOC`, zero cycles).
2. Confirm `scripts/prepare-component-packages.ts` emits valid `dist/index.js` + `dist/index.d.ts`, `"sideEffects": false`, clean subpath exports (`@openclient/core/{consent,ssr,pwa,router,i18n}`, `@openclient/ui-ecosystem/{live-tv,music,books,admin,syncplay}`), and rewrites cross-package imports cleanly (`../domUtils.js` -> `@openclient/ui-kit/dom-utils`, `../../core/...` -> `@openclient/core/...`).
3. Verify offline with a live local HTTP mock registry test (see `shared-browser-client-components/tests/packagePublishing.test.mjs` and `best-media-software-system-ever/src/release/__tests__/componentRegistry.test.mjs`):
   - First `buildPublishPlan` -> marks all new versions `publish` in strict topological order.
   - Second `buildPublishPlan` after publish -> marks all existing versions `skip-existing` idempotently.
   - `resolveComposerComponentRegistry({ registryUrl, verifyOnRegistry: true })` -> `ok: true`, `missingOnRegistry: []`.
4. If adding a new package under `build-once-spa-platform/packages/`, run `npm run release:check` in `platform` and symlink `node_modules/@build-once-spa/<pkg>` + `node_modules/.bin/` in sibling repos.

## 4. Pre-Publish Security, IP & Manifest Hygiene Gate

**Zone 1 consent required:** `npm publish` / `pnpm publish` and release tag pushes are Zone 1 actions. Prepare and verify on a `feat/*` branch, open an unmerged PR, report the exact packages/versions/targets and verification status, then stop at the Zone 2 boundary. Execute publish/tag steps only after explicit, single-use, target-specific user approval in a fresh message.

**Consumer reference hygiene (`SHOULD` — RFC-004 §4.6):** do not force a public package publish solely to unblock internal fan-out; use an internal/private registry, pre-release dist-tag, immutable SHA/tag, or workspace path when public release is not appropriate. Consumer PRs should pin released semver and avoid mutable feature-branch refs/placeholder pins; a temporary-wiring exception is permitted only for urgent/blocking atomic rollouts with an immutable SHA, documented human acceptance in the PR description, expected durable coordinate, cleanup owner, and `<= 7 days`/next-release expiry.

Before publishing packages or pushing new repos publicly:
1. Run `python3 <workspace-verify-scripts>/audit_publish_safety.py --strict --history` to verify zero leaked tokens/keys, tracked `.env`/`.DS_Store` files, hardcoded personal workstation paths, or proprietary vendor strings in working trees or commit history.
2. Ensure non-publishable manifests (`tools/package.json`, private app roots) set `"private": true`, while publishable packages declare `"sideEffects": false`, tight `"files"` whitelists, and runtime-only `"dependencies"`.
3. **Registry-Ingested Consumer Dependencies (`SHOULD` — Tier 2 Soft Heuristic):** Keep independent consumer repos on semver ranges (`^x.y.z`) installed via `npm install` against an injectable registry (local Verdaccio via `build-once-spa-platform/tools/verdaccio.config.yaml` for incremental dev; GitHub Packages / CodeArtifact / Artifactory / npmjs in CI/prod) instead of `file:../` links. Keep `.npmrc` gitignored and ship secret-free `.npmrc.example` templates; use `rewriteFileDepsForPublish` / `syncConsumerPackageDependencies` for automated syncs and confirm git author email matches the intended public identity.
4. **Iterative Topological Publish-Before-Consume Rollout (`SHOULD` — Tier 2 Soft Heuristic):** Assume any unpublished internal package will fail downstream `npm ci` (`E404`) if referenced prematurely. Roll out iteratively in strict topological order until every internal package is published and CI-tested end-to-end:
   - **Layer 0 (`build-once-spa-platform`):** Ensure self-contained builds/typechecks and bundle any shared CI scripts (`lint`, `coverage-gate`, `check-quality`) inside published `@build-once-spa/*` packages (zero `../` sibling paths in downstream repos) → commit, pass CI, publish Layer 0, verify with `npm view`.
   - **Layer 1 (`shared-browser-client-components`, `openclient-security-plane`):** Verify `npm ci` resolves published Layer 0 packages cleanly → pass standalone CI → publish Layer 1 (`@openclient/*` / `shared-browser-client-components`), verify with `npm view`.
   - **Layer 2 (`best-media-software-system-ever`):** Verify `npm ci` resolves published Layer 0 + Layer 1 packages cleanly → pass full standalone CI (`typecheck`, `lint`, `coverage`, `build:all-targets`, `test:e2e`).
