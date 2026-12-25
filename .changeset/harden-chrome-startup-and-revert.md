---
"@build-once-spa/deploy-cli": patch
---

Harden headless Chrome browser-smoke startup with a 30s minimum startup timeout, bounded retries on fresh profiles, dbus-noise-filtered diagnostics, and an actionable `contents: write` hint when automated revert-branch creation fails with 404.
