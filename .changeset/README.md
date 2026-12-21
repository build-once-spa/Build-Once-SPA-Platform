# Changesets

This monorepo uses [Changesets](https://github.com/changesets/changesets) for automated semantic versioning and changelog generation across all six publishable packages under `packages/*`:

- `@build-once-spa/runtime-base-path`
- `@build-once-spa/react`
- `@build-once-spa/vue`
- `@build-once-spa/vite`
- `@build-once-spa/cdk-spa-preview`
- `@build-once-spa/deploy-cli`

## Adding a Changeset

When a PR changes any publishable package, record a changeset before merging:

```bash
npm run changeset
```

Merging to `main` triggers `.github/workflows/release.yml`, which opens (or updates) a Release PR bumping package versions and `CHANGELOG.md` files. Merging that Release PR changes `packages/*/package.json` on `main`, which triggers `publish-packages.yml` to publish to npm; this merge is the human approval gate. A manual dispatch of `release.yml` remains for dry runs and GitHub Packages (`registry=github`).
