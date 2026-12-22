# @build-once-spa/deploy-cli

## 0.3.0

### Minor Changes

- a5206bf: ### What Changed & Why It Matters
  
  Adds zero-click Firebase Hosting site auto-provisioning and multi-subpath SPA stamping for GCP Firebase Hosting Spark rollouts (`bbcawodu/portfolio#46`):
  
  - Adds `ensureFirebaseHostingSite` (`GET` -> `404` -> `POST /v1beta1/projects/{projectId}/sites?siteId={siteId}`) so CI workflows auto-create missing Firebase Hosting sites idempotently with zero Console clicks.
  - Upgrades `stamp-static --platform firebase-hosting` with optional `--site` / `--project` flags to emit `.firebaserc` target bindings and auto-discovered nested subpath SPA rewrites (`/defense/**`, `/finance/**`, `/bio/**`).
  - Upgrades `reusable-firebase-hosting-deploy.yml` with idempotent site provisioning, `post-build-command`, and multi-subpath live Chromium verification, and adds `firebase-hosting.yml` deploying `Build-Once-SPA-Platform` to `openweb-static-hosting`.

## 0.2.0

### Minor Changes

- 5406ce7: ### What Changed & Why It Matters
  
  - **Automated origin rollback & unmerged revert PR (`#63`):** Added `isAgenticKillSwitchActive`, `resolveLastLiveVerifiedSha`, and `openAutoRevertPullRequest` to `@build-once-spa/deploy-cli` so post-deploy live verification failures can automatically restore the last `delivery:live-verified` release on Firebase Hosting (via REST `v1beta1`) and open an unmerged conflict-free `revert/sha-*` PR for human review — while halting immediately whenever `AGENTIC_KILL_SWITCH=1` is set and failing safe on HTTP `401`/`403`.
  - **Verified GCP & Firebase Hosting Spark bootstrap runbook (`#68`):** Added `docs/gcp-firebase-spark-bootstrap-runbook.md` with a verified 7-screen Console walkthrough (Spark `$0` free baseline, 5 static sites, optional `$5` Cloud Billing budget alerts, 4 required APIs, keyless `firebase-deployer` SA, GitHub OIDC Workload Identity Federation, and GitHub Actions secrets).

## 0.1.6

### Patch Changes

- 81effb2: ### What Changed & Why It Matters
  
  Previously, `@build-once-spa/deploy-cli` was coupled exclusively to AWS S3 and CloudFront, leaving static site deployments blocked whenever AWS CloudFront account restrictions applied.
  
  `@build-once-spa/deploy-cli` now ships a provider-agnostic **`HostingProviderAdapter`** port (`resolveHostingProviderAdapter`, `createAwsS3CloudFrontAdapter`, `createGcpFirebaseHostingAdapter`, and dual-mode **`createFirebaseHostingRestClient`** for Firebase Hosting REST `v1beta1` using keyless GCP Workload Identity Federation OAuth tokens), adds `'firebase-hosting'` support to `stamp-static` (emitting `firebase.json`) and `verify`, adds `preview-cleanup` and `rollback` CLI commands, enforces verified Firebase Spark free-tier quotas (`10 GiB` storage / `2 GiB` single-file cap / `14d` preview TTL), and includes `.github/workflows/reusable-firebase-hosting-deploy.yml`.
