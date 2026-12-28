---
"@build-once-spa/npm-publisher": minor
"@build-once-spa/governance": minor
"@build-once-spa/agentic": patch
"@build-once-spa/cdk-spa-preview": patch
"@build-once-spa/client-router": patch
"@build-once-spa/contracts": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/math": patch
"@build-once-spa/react": patch
"@build-once-spa/runtime-base-path": patch
"@build-once-spa/vite": patch
"@build-once-spa/vue": patch
"@build-once-spa/webpack": patch
---

Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
