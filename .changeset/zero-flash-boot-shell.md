---
"@build-once-spa/runtime-base-path": patch
---

**What Changed & Why It Matters:** Added `DEFAULT_BOOT_SHELL_DELAY_MS` (`180`), `buildBootShellStyleCss`, and `renderZeroFlashBootShell` to `@build-once-spa/runtime-base-path` and updated all four example SPAs (`pnl-explorer`, `bio-imaging`, `clinical-portal`, `mission-console`) to hold `[data-boot-shell]` at `opacity: 0` for the first `180ms` with `prefers-reduced-motion` and `:not(:defined)` Web Component containment guards, eliminating the `0ms` `"Loading..."` / `"Booting..."` text flash on fast hard reloads.

- Resolves `build-once-spa/Build-Once-SPA-Platform#421`.
