---
"@build-once-spa/governance": minor
---

Add the platform-independent parallel task runner CLI (`build-once-gov run-parallel`) and exported `runParallelTasks`, `resolveParallelTasks`, and `formatParallelReport` helpers supporting npm scripts, `.ts`/`.mts`/`.js`/`.mjs`/`.cjs` files, and executable scripts with `shell: false`, bounded concurrency, `--settle` / `--fail-fast`, and `SIGINT`/`SIGTERM` cleanup for Build-Once-SPA-Platform#317.
