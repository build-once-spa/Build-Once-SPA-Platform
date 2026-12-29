# `@build-once-spa/create-app`

Zero-side-effect scaffolding CLI and template planner for thin **React**, **Vue**, and **zero-dependency** build-once SPAs, with living template artifacts guarded by `--check-sync`.

## CLI Usage

```bash
npx @build-once-spa/create-app my-spa --framework react
npx @build-once-spa/create-app my-vue-spa --framework vue --bundler vite
npx @build-once-spa/create-app my-vanilla-spa --framework zero-dep --bundler tsc-esm
```

## Living Template Presets & Drift Gate

```bash
# Generate or sync all 3 living template artifacts
npx @build-once-spa/create-app --sync-templates templates

# Fail closed on any drift
npx @build-once-spa/create-app --sync-templates --check-sync templates
```

## Programmatic API

- `planScaffold(options)` — Pure, zero-side-effect planner returning deterministic `PlannedFile[]`
- `writeScaffold(plan, targetDir, dryRun)` — Writes planned files to disk (or previews on `dryRun`)
- `checkScaffoldSync(plan, targetDir)` — Verifies target directory matches `plan` without drift
- `dispatchCliCommand(argv, context)` — Structured CLI dispatcher

## Options

- `--framework <react|vue|zero-dep>` — Target SPA framework (required in non-TTY unless `--preset` is set)
- `--bundler <vite|webpack|tsc-esm>` — Bundler mode (`vite` default for `react`/`vue`; `tsc-esm` default for `zero-dep`)
- `--deploy <firebase|github-pages|cloudflare|aws-cdk|none>` — Wire `@build-once-spa/deploy-cli` and delivery workflow
- `--governance <minimal|strict>` — Configure `build-once-spa.config.ts` and `@build-once-spa/governance`
- `--agentic <none|base>` — Opt-in `@build-once-spa/agentic` config
- `--preset <template-spa-react|template-spa-vue|template-spa-zero-dep>` — Deterministic living template preset
- `--dry-run`, `--check-sync`, `--sync-templates`, `--install`, `--json`
