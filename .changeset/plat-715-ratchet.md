---
"@build-once-spa/contracts": minor
"@build-once-spa/governance": minor
"@build-once-spa/cdk-spa-preview": patch
---

Add 1-line closed-world enum guard and parser helpers (`@build-once-spa/contracts`), extend `checkStrictTsConfig` to block strict flag downgrades in `tsconfig.test.json` and workspace tsconfigs, fail closed on unjustified `allowedCastFiles`/`allowedDirs` additions and omitted `--base` with `--body-file` in `check-changeset`, and enable `exactOptionalPropertyTypes` across `tsconfig.test.json` and `@build-once-spa/cdk-spa-preview`.
