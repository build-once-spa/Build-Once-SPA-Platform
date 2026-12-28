---
"@build-once-spa/deploy-cli": patch
---

Raise `DEFAULT_SELECTOR_TIMEOUT_MS` in `deploy-cli` browser smoke polling from `3000` ms to `10000` ms so cold-CDN multi-script SPA boots (e.g., `best-media`) finish hydrating before `browser-dom-render` fails. Also assert semver matching in `@build-once-spa/contracts` surface tests so automated Changeset version bumps pass cleanly.
