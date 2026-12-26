<div align="center">

# Cloud Hosting & Preview Provider Adapters (`AWS` + `GCP Firebase Hosting Spark + WIF`)

**Vendor-neutral `HostingProviderAdapter` port in `@build-once-spa/deploy-cli` unifying AWS S3/CloudFront and GCP Firebase Hosting (Spark `$0` free baseline, ephemeral PR preview channels, atomic rollback, and keyless GitHub OIDC Workload Identity Federation).**

[![RFC-002 Ch. 02](https://img.shields.io/badge/RFC--002-Cloud_Contracts-22c55e.svg)](#provider-adapter-contract)
[![Firebase Spark $0](https://img.shields.io/badge/GCP_Firebase-Spark_%240_Baseline-0ea5e9.svg)](#verified-firebase-hosting-spark-quotas)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**Verified Firebase Spark Quotas →**](#verified-firebase-hosting-spark-quotas) · [**CLI & Workflow Reference →**](#cli--workflow-reference) · [**Programmatic Exports →**](#programmatic-exports)

</div>

---

## Problem Solved

`@build-once-spa/deploy-cli` previously coupled `plan` and `deploy` exclusively to AWS S3 and CloudFront (`aws s3 sync`, `aws cloudfront create-invalidation`), leaving deployments blocked whenever an AWS CloudFront account restriction applied.

`@build-once-spa/deploy-cli` now implements the RFC-002 Chapter 02 **`HostingProviderAdapter`** port with interchangeable **AWS S3 + CloudFront** and **GCP Firebase Hosting (Spark free tier + Preview Channels + keyless WIF REST `v1beta1`)** adapters, keeping legacy `--bucket` AWS flags 100% backwards-compatible.

---

## Configuration & Data Contract

Resolution precedence (highest to lowest): **CLI flags (`--provider`, `--project`, `--site`, `--bucket`, `--expires`) > Env vars (`FIREBASE_HOSTING_LIVE_URL`, `GOOGLE_OAUTH_ACCESS_TOKEN`, `CLOUDSDK_AUTH_ACCESS_TOKEN`) > built-in defaults (`aws-s3-cloudfront` when `--bucket` is given; `gcp-firebase-hosting` when `--project`/`--site` is given)**.

| Option / Field | Type | Default | Constraints |
| :--- | :--- | :--- | :--- |
| `--provider` | `'aws-s3-cloudfront' \| 'gcp-firebase-hosting'` | Auto-inferred | Fails fast with `400` on unknown provider. |
| `--project` / `--site` | `string` | — | Required for `gcp-firebase-hosting` (`projectId`, `siteId`). |
| `--bucket` / `--distribution-id` | `string` | — | Required `--bucket` for `aws-s3-cloudfront`. |
| `--expires` | `string` | `'14d'` | Firebase preview channel TTL (`--expires 14d`, REST `1209600s`). |
| `FIREBASE_HOSTING_LIVE_URL` | `string` | `'https://firebasehosting.googleapis.com'` | Dual-mode REST `v1beta1` base URL override for wire testing. |
| `GOOGLE_OAUTH_ACCESS_TOKEN` | `string` | `CLOUDSDK_AUTH_ACCESS_TOKEN` | Short-lived OAuth2 Bearer token from GCP WIF (`0` static JSON keys). |

---

## Verified Firebase Hosting Spark Quotas

Verified against official Firebase Hosting Spark (free tier, `$0/mo`, no credit card required) documentation:

| Quota Dimension | Spark Free-Tier Limit | Enforcement in `@build-once-spa/deploy-cli` |
| :--- | :--- | :--- |
| **Project Hosting Storage** | **`10 GiB`** (`10,737,418,240 B`) | Hard pre-upload check in `evaluateFirebaseSparkQuotas` |
| **Max Single File Size** | **`2 GiB`** (`2,147,483,648 B`) | Hard pre-upload check in `evaluateFirebaseSparkQuotas` |
| **Daily Data Transfer** | **`360 MiB/day`** (`~10 GiB/mo`) | Exposed via `FIREBASE_SPARK_QUOTAS.dailyTransferBytes` |
| **Preview Channel Hygiene** | Project channel count quota (`429` if leaked) | Default `--expires 14d`; quota-aware `ensurePreviewChannel` evicts oldest closed-PR `pr-*` channels (never open PRs when known, never `live`) with bounded retries; merged PRs trigger `preview-cleanup` (Firebase REST + S3) as a warning-only post-merge job |

---

## CLI & Workflow Reference

- `build-once-spa stamp-static --dist dist --platform firebase-hosting --base-path /` — stamps `index.html` and emits self-contained `dist/firebase.json` (immutable `/assets/**`, 300s HTML/`version.json`, SPA rewrites).
- `build-once-spa plan|deploy --mode preview|release --dist dist --provider gcp-firebase-hosting --project <id> --site <site> [--pr <n> --expires 14d | --release-id <sha>]`
- `build-once-spa preview-cleanup --pr <n> --project <id> --site <site> [--dry-run]`
- `build-once-spa rollback --target-release <id> --project <id> --site <site> [--dry-run]`
- `build-once-spa rollback --auto-last-verified --repo <owner/repo> --failed-sha <sha> --project <id> --site <site> --execute-rest [--open-revert-pr --issues <1,2> --reason <text>]` (halts when `AGENTIC_KILL_SWITCH=1`; fail-safe on HTTP `401`/`403`)
- `build-once-spa verify --url <url> --platform firebase-hosting --expected-sha <sha> --browser`
- Reusable GitHub Actions workflow: [`.github/workflows/reusable-firebase-hosting-deploy.yml`](../../.github/workflows/reusable-firebase-hosting-deploy.yml) (keyless `google-github-actions/auth@v2` WIF OIDC + fail-safe `auto-rollback-on-failure` & `auto-revert-pr-on-failure`). Preview channels are ensured before uploads with bounded closed-PR eviction on `429 RESOURCE_EXHAUSTED`; callers that include `pull_request: types: [..., closed]` also trigger a merge-only cleanup job for `pr-N` that exits 0 and emits `::warning::` + step summary on failure (never blocks ticket completion).
- Reusable S3/CloudFront workflow: [`.github/workflows/spa-preview-release.yml`](../../.github/workflows/spa-preview-release.yml) includes the same merge-only, warning-only `cleanup-pr-preview` job for `previews/pr-N/`. Callers add `closed` to their `pull_request` types; `build-once`/`deploy-pr-preview` skip closed events.
- GitHub Pages deployments are main-only (`push: main` / `workflow_dispatch`); no per-PR preview needs cleanup.

Exit codes: `0` (`200 OK`), `1` (`400` invalid flags/provider, `409` `AGENTIC_KILL_SWITCH` active, or upstream API/CLI error).

---

## Programmatic Exports

- `HOSTING_PROVIDERS`, `FIREBASE_SPARK_QUOTAS`, `isHostingProviderId`, `resolveHostingProviderAdapter`, `executeHostingPlan`
- `createAwsS3CloudFrontAdapter`, `createGcpFirebaseHostingAdapter`, `createFirebaseHostingRestClient` (`listPreviewChannels`, `ensurePreviewChannel`, `upsertPreviewChannel`, `deletePreviewChannel`, `deployStaticFiles`, `rollbackToCommitSha`), `evaluateFirebaseSparkQuotas`
- `isAgenticKillSwitchActive`, `resolveLastLiveVerifiedSha`, `openAutoRevertPullRequest`

---

## Where to Go Next

- GCP & Firebase Hosting Spark bootstrap runbook: [`../how-to/gcp-firebase-spark-bootstrap-runbook.md`](../how-to/gcp-firebase-spark-bootstrap-runbook.md)
- Governance config contract: [`./governance-config-contract.md`](./governance-config-contract.md)
- Deploy CLI package overview: [`../../packages/deploy-cli/README.md`](../../packages/deploy-cli/README.md)
