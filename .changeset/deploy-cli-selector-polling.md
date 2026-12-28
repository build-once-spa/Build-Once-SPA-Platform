---
"@build-once-spa/deploy-cli": patch
---

Poll `document.querySelector(expectSelector)` every 100ms up to `selectorTimeoutMs` (default 3000ms) after `settleMs` in browser smoke runners so async SPA hydration finishes reliably before asserting DOM readiness.
