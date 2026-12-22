# @build-once-spa/deploy-cli

## 0.1.6

### Patch Changes

- 81effb2: ### What Changed & Why It Matters
  
  Previously, `@build-once-spa/deploy-cli` was coupled exclusively to AWS S3 and CloudFront, leaving static site deployments blocked whenever AWS CloudFront account restrictions applied.
  
  `@build-once-spa/deploy-cli` now ships a provider-agnostic **`HostingProviderAdapter`** port (`resolveHostingProviderAdapter`, `createAwsS3CloudFrontAdapter`, `createGcpFirebaseHostingAdapter`, and dual-mode **`createFirebaseHostingRestClient`** for Firebase Hosting REST `v1beta1` using keyless GCP Workload Identity Federation OAuth tokens), adds `'firebase-hosting'` support to `stamp-static` (emitting `firebase.json`) and `verify`, adds `preview-cleanup` and `rollback` CLI commands, enforces verified Firebase Spark free-tier quotas (`10 GiB` storage / `2 GiB` single-file cap / `14d` preview TTL), and includes `.github/workflows/reusable-firebase-hosting-deploy.yml`.
