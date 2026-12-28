---
"@build-once-spa/runtime-base-path": minor
"@build-once-spa/vite": minor
---

**What Changed & Why It Matters:** Added zero-dependency, bundler-agnostic `transformAppShellHtml` (`'prerender'`, `'delayed'`, `'canvas-only'`) to `@build-once-spa/runtime-base-path`, integrated `appShell` + `modulepreload` extraction into `@build-once-spa/vite`, introduced initial `@build-once-spa/webpack@0.1.0` (`BuildOnceSpaWebpackPlugin` on `compilation.hooks.processAssets`), and migrated all four example Vite SPAs (`clinical-portal`, `mission-console`, `pnl-explorer`, `bio-imaging`) off duplicated inline boot-shell HTML/CSS.

- Closes `#427`.
