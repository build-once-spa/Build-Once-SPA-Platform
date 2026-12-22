---
"@build-once-spa/governance": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/npm-publisher": patch
---

### What Changed & Why

- **Problem:** In `bin/cli.mjs` across `@build-once-spa/governance`, `@build-once-spa/deploy-cli`, and `@build-once-spa/npm-publisher`, setting `process.exitCode = 1` lived inside the `else if (!response.ok)` branch after `if (typeof response.rawText === 'string')`. As a result, any failing command returning `rawText` (including `--compact` and `--format markdown` failures) exited with status `0` unless an explicit `response.exitCode` was set.
- **Fix:** Decoupled exit-code evaluation from stdout/stderr formatting (matching `@build-once-spa/agentic`) so explicit numeric `response.exitCode` takes precedence and any `!response.ok` result always exits with code `1`.
- **Verification:** Added a subprocess CLI regression test verifying that failing `--compact` commands return exit status `1` while passing `--compact` commands return exit status `0`.
