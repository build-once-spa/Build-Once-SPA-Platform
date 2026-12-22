---
"@build-once-spa/deploy-cli": minor
---

### What Changed & Why It Matters

Adds zero-click Firebase Hosting site auto-provisioning and multi-subpath SPA stamping for GCP Firebase Hosting Spark rollouts (`bbcawodu/portfolio#46`):

- Adds `ensureFirebaseHostingSite` (`GET` -> `404` -> `POST /v1beta1/projects/{projectId}/sites?siteId={siteId}`) so CI workflows auto-create missing Firebase Hosting sites idempotently with zero Console clicks.
- Upgrades `stamp-static --platform firebase-hosting` with optional `--site` / `--project` flags to emit `.firebaserc` target bindings and auto-discovered nested subpath SPA rewrites (`/defense/**`, `/finance/**`, `/bio/**`).
- Upgrades `reusable-firebase-hosting-deploy.yml` with idempotent site provisioning, `post-build-command`, and multi-subpath live Chromium verification, and adds `firebase-hosting.yml` deploying `Build-Once-SPA-Platform` to `openweb-static-hosting`.
