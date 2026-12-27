---
"@build-once-spa/runtime-base-path": minor
---

**What Changed & Why It Matters:** Added `DEFAULT_BOOT_SHELL_DELAY_MS` (`180`), `buildBootShellStyleCss`, `renderZeroFlashBootShell`, and shared `fetchVersionManifest` / `formatVersionSummary` utilities to `@build-once-spa/runtime-base-path` and updated all four example SPAs (`pnl-explorer`, `bio-imaging`, `clinical-portal`, `mission-console`) to eliminate the `0ms` boot text flash and deduplicate `version.json` provenance fetching.

- Resolves `build-once-spa/Build-Once-SPA-Platform#421`.
