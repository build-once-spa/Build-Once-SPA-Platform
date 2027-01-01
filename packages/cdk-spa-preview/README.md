<div align="center">

# `@build-once-spa/cdk-spa-preview`

**AWS CDK v2 L3 constructs (`BuildOnceSpaConstruct`, `CodeArtifactRegistryConstruct`), CloudFront Functions JS 2.0 subpath router/preview-gate/canary generator, and vendor-neutral multi-cloud SPA hosting contract.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![AWS CDK v2](https://img.shields.io/badge/AWS%20CDK-%5E2.150.0-FF9900.svg?logo=amazonaws&logoColor=white)](https://docs.aws.amazon.com/cdk/v2/guide/home.html)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Jump to:** [**Quickstart →**](#quickstart) · [**BuildOnceSpaConstruct Contract →**](#buildoncespaconstructprops-data-contract) · [**Viewer-Request & Canary Rules →**](#viewer-request-preview-gate--canary-contracts) · [**CodeArtifact Construct →**](#codeartifactregistryconstructprops) · [**Cloud-Agnostic Policy →**](#vendor-neutral-spa-hosting-contract) · [**Walkthrough (`DEMO.md`) →**](./DEMO.md)

</div>

> [!IMPORTANT]
> Provisions 100% inside your AWS account: private versioned S3 (`BLOCK_ALL`, SSE-S3, `enforceSSL`), CloudFront OAC (HTTP/2+3), split cache policies, `X-Robots-Tag: noindex, nofollow` preview isolation, edge preview gating, cache-safe canary splitting, and automated S3 lifecycle expiration.

---

## Problem Solved

1. **Global CloudFront 404 Rewrites Break Subpath Previews:** Generic S3/CloudFront SPA templates map every `404` to `/index.html`, loading production instead of `/previews/pr-142/index.html` on deep links and failing bare prefix URLs (`/previews/pr-142`).
2. **Public Exposure & Cost Sprawl of Ephemeral Previews:** Uploading previews without edge access control leaks pre-release features publicly, while omitting lifecycle expiration accumulates S3 storage costs indefinitely.
3. **CDN Cache Poisoning & Canary Cross-Pollination:** Uniform TTLs serve stale `index.html` or under-cache hashed assets; percentage canary splits without cache-key variance leak canary HTML to stable users.
4. **Private Registry IAM Boilerplate:** Setting up an IaC-managed private AWS CodeArtifact npm registry with least-privilege read/publish IAM policies requires repetitive domain, repository, and ARN plumbing.

---

## Quickstart

```bash
npm install @build-once-spa/cdk-spa-preview aws-cdk-lib constructs
```

```ts
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { BuildOnceSpaConstruct } from '@build-once-spa/cdk-spa-preview';

export class PortalHostingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const spa = new BuildOnceSpaConstruct(this, 'SpaHosting', {
      appName: 'my-portal',
      environment: 'stg',
      previewAccessControl: { allowedTokens: ['qa-lab-secret-token'] },
      canary: { canaryReleasePath: '/releases/v2.5.0-rc1', rolloutPercentage: 10 },
    });

    void spa.siteUrl;
  }
}
```

### 5-Minute GitHub Actions Ephemeral PR Preview Recipe

Deploy the same build-once `dist/` artifact to `/previews/pr-<N>/` on every pull request using AWS OIDC; `BuildOnceSpaConstruct` automatically expires preview objects after `previewRetentionDays` (`7` days non-prod, `14` days prod):

```yaml
# .github/workflows/pr-preview.yml
name: Ephemeral PR Preview
on:
  pull_request:
    types: [opened, synchronize, reopened]

permissions:
  id-token: write
  contents: read

jobs:
  preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_DEPLOY_ROLE_ARN }}
          aws-region: us-east-1
      - name: Sync immutable build to PR preview prefix
        env:
          PR_NUM: ${{ github.event.pull_request.number }}
          BUCKET: ${{ vars.SPA_BUCKET_NAME }}
          DIST_ID: ${{ vars.SPA_DISTRIBUTION_ID }}
        run: |
          aws s3 sync dist/ "s3://${BUCKET}/previews/pr-${PR_NUM}/" --delete \
            --exclude "index.html" --cache-control "public,max-age=31536000,immutable"
          aws s3 cp dist/index.html "s3://${BUCKET}/previews/pr-${PR_NUM}/index.html" \
            --cache-control "public,max-age=60"
          aws cloudfront create-invalidation --distribution-id "${DIST_ID}" \
            --paths "/previews/pr-${PR_NUM}/*"
```

---

## `BuildOnceSpaConstructProps` Data Contract

All props are exported from `@build-once-spa/cdk-spa-preview` (`src/BuildOnceSpaConstruct.ts`). Environment production classification uses `['prd', 'prod', 'production'].includes(environment.toLowerCase())`.

| Prop | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `appName` | `string` | Yes | — | Logical app name embedded in CloudFront comments and cache/response-header policy comments. |
| `environment` | `string` | Yes | — | Environment identifier (`dev`, `stg`, `prd`, `prod`, `production`). Drives production defaults for retention and `removalPolicy`. |
| `previewPrefix` | `string` | No | `'previews'` | S3/URL root for ephemeral PR previews (`/<previewPrefix>/pr-<N>/`). Leading/trailing slashes stripped. |
| `releasePrefix` | `string` | No | `'releases'` | S3/URL root for pinned immutable releases (`/<releasePrefix>/<id>/`). Leading/trailing slashes stripped. |
| `previewRetentionDays` | `number` | No | `14` (prod) / `7` (non-prod) | S3 Lifecycle expiration (days) for objects under `${previewPrefix}/`. |
| `noncurrentVersionExpirationDays` | `number` | No | `30` (prod) / `14` (non-prod) | S3 Lifecycle expiration (days) for noncurrent S3 object versions. (Incomplete multipart uploads always abort after `1` day.) |
| `removalPolicy` | `cdk.RemovalPolicy` | No | `RETAIN` (prod) / `DESTROY` (non-prod) | Bucket deletion policy on stack destroy (`autoDeleteObjects` enabled only when `DESTROY`). |
| `domain` | `CustomDomainConfig` | No | `undefined` | Optional Route 53 A/AAAA alias records + ACM TLS certificate. |
| `priceClass` | `cloudfront.PriceClass` | No | `PriceClass.PRICE_CLASS_100` | CloudFront edge price class (`PRICE_CLASS_100`, `PRICE_CLASS_200`, `PRICE_CLASS_ALL`). |
| `previewAccessControl` | `PreviewAccessControlConfig` | No | `undefined` | Enables JS 2.0 edge gating (`403` + `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow`) on `${previewPrefix}/*`. |
| `canary` | `CanaryRoutingConfig` | No | `undefined` | Enables deterministic `0–100%` root `/` canary routing + automatic HTML `CachePolicy` query/cookie variance. |
| `securityDefaults` | `SecurityHeadersConfig` | No | `strict` profile defaults | Overrides CloudFront `ResponseHeadersPolicy` settings (CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, custom headers). |
| `enableSecurityHeaders` | `boolean` | No | `true` | Attaches default CloudFront `ResponseHeadersPolicy` to root, HTML, and preview behaviors. Set `false` for legacy opt-out. |
| `additionalBehaviors` | `Readonly<Record<string, cloudfront.BehaviorOptions>>` | No | `{}` | Extra CloudFront path behaviors merged after built-in HTML, `version.json`, and preview behaviors. |

### `SecurityHeadersConfig` (`cdk-security-defaults`)

`BuildOnceSpaConstruct` enforces OAC-only S3 access (`BLOCK_ALL`, `enforceSSL: true`) and attaches a CloudFront `ResponseHeadersPolicy` by default (`schemaVersion: '1.0.0'` via `resolveSecurityDefaults`):

- **Profiles & Precedence:** `profile` (`'strict'` default, `'balanced'`, `'relaxed'`) sets baseline CSP directives; explicit `contentSecurityPolicy` directive fields or string override the profile base; `enableSecurityHeaders: false` opts out of attaching the default security headers policy.
- **Default Headers:** `Strict-Transport-Security` (`max-age=63072000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, and `X-Robots-Tag: noindex, nofollow` on preview behaviors.
- **Fail-Closed Validation:** `resolveSecurityDefaults` throws `CdkSecurityDefaultsError` (`INVALID_POLICY_INPUT`, `UNSAFE_HEADER_VALUE`, `INVALID_CSP_DIRECTIVE`, `INVALID_HSTS_MAX_AGE`) on CR/LF/NUL characters, non-positive HSTS max-age, or `'unsafe-eval'` under `'strict'`.

### `CustomDomainConfig`

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `domainName` | `string` | Yes | — | Full FQDN attached to CloudFront `domainNames` and Route 53 `A`/`AAAA` alias records. |
| `hostedZoneId` | `string` | Yes | — | Existing Route 53 Hosted Zone ID (`fromHostedZoneAttributes`). |
| `zoneName` | `string` | Yes | — | Root DNS zone name (e.g. `'example.com'`). |
| `certificateArn` | `string` | No | Auto-provisioned DNS-validated ACM cert | Optional existing ACM certificate ARN (must be in `us-east-1` for CloudFront). |

### Provisioned Properties & CloudFormation Outputs (`BuildOnceSpaConstruct`)

| Construct Property | CloudFormation Output ID | Value |
| :--- | :--- | :--- |
| `bucket` (`s3.Bucket`) | `BucketName` | Private versioned S3 bucket name (`--bucket` for `@build-once-spa/deploy-cli`). |
| `distribution` (`cloudfront.Distribution`) | `DistributionId` | CloudFront distribution ID (`--distribution-id`). |
| `distribution.distributionDomainName` | `DistributionDomainName` | CloudFront edge hostname. |
| `siteUrl` (`string`) | `SiteUrl` | Primary `https://` origin URL (`domain.domainName` or `distributionDomainName`). |
| `viewerRequestFunction` (`cloudfront.Function`) | — | CloudFront Function JS 2.0 runtime handle. |

Built-in CloudFront HTML cache policy TTLs: `defaultTtl: 60s`, `minTtl: 0s`, `maxTtl: 300s` (Gzip + Brotli). Built-in preview behaviors always attach `X-Robots-Tag: noindex, nofollow`.

---

## Viewer-Request, Preview Gate & Canary Contracts

`createViewerRequestFunctionCode(input?)` (`src/viewerRequestSource.ts`) accepts either `readonly string[]` (shorthand for `subpathRoots`) or `ViewerRequestFunctionOptions`, and can be used standalone in Terraform/CloudFormation stacks.

### `ViewerRequestFunctionOptions`

| Field | Type | Default | Sanitization / Behavior |
| :--- | :--- | :--- | :--- |
| `subpathRoots` | `readonly string[]` | `['previews', 'releases']` | Trimmed segments matching `/^[a-zA-Z0-9_-]+$/`; falls back to `['previews', 'releases']` if empty after sanitization. |
| `previewPrefix` | `string` | `'previews'` | Sanitized against `/^[a-zA-Z0-9_-]+$/` (falls back to `'previews'`). |
| `previewAccessControl` | `PreviewAccessControlConfig` | Disabled (`{ enabled: false }`) | When supplied, gates every request under `/<previewPrefix>/*`. |
| `canary` | `CanaryRoutingConfig` | Disabled (`{ enabled: false }`) | Active when supplied with a non-empty `canaryReleasePath`. |

### `PreviewAccessControlConfig` & Evaluation Precedence

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `allowedTokens` | `readonly string[]` | `[]` | Shared secret tokens accepted via header, cookie, or one-time query param. |
| `allowedIps` | `readonly string[]` | `[]` | Exact viewer IP addresses (`event.viewer.ip`) bypassed without tokens. |
| `headerName` | `string` | `'x-preview-token'` | Lowercased HTTP request header checked against `allowedTokens`. |
| `cookieName` | `string` | `'spa_preview_token'` | Cookie checked against `allowedTokens` and set on query bootstrap. |
| `queryParamName` | `string` | `'preview_token'` | Query param triggering a `302` redirect that strips the token from the URL and sets `HttpOnly; Secure; SameSite=Lax; Path=/<previewPrefix>; Max-Age=43200`. |

**Access evaluation precedence:** `allowedIps` → `headerName` → `cookieName` → `queryParamName` (`302` cookie bootstrap) → **`403 Forbidden`** (`Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`).

### `CanaryRoutingConfig` & Routing Precedence

| Field | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `canaryReleasePath` | `string` | Yes | — | Target release prefix (normalized with leading `/`, e.g. `'/releases/v2.5.0-rc1'`). |
| `rolloutPercentage` | `number` | Yes | — | Clamped & rounded integer `0`–`100` (`Math.max(0, Math.min(100, Math.round(...)))`). |
| `cookieName` | `string` | No | `'spa_release_channel'` | Cookie override (`canary` or `stable`; also added to CloudFront HTML cache-key allowlist). |
| `queryParamName` | `string` | No | `'release'` | Query override (`?release=canary` or `?release=stable`; also added to CloudFront HTML cache-key allowlist). |

**Canary evaluation precedence:** `?release=canary|stable` → `cookieName=canary|stable` → `rolloutPercentage <= 0` (`false`) / `>= 100` (`true`) → deterministic FNV-1a bucket (`% 100 < rolloutPercentage`) over `event.viewer.ip || user-agent || 'default'`.

---

## `CodeArtifactRegistryConstructProps`

Provisions an IaC-managed private AWS CodeArtifact domain + npm repository plus least-privilege `readPolicy` and `publishPolicy` (`iam.ManagedPolicy`) with `sts:AWSServiceName = codeartifact.amazonaws.com` conditions (`src/CodeArtifactRegistryConstruct.ts`):

| Prop | Type | Required | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `domainName` | `string` | Yes | — | Must match `/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/` (throws `Error` if invalid). |
| `repositoryName` | `string` | Yes | — | Must match `/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/` (throws `Error` if invalid). |
| `upstreamExternalConnection` | `string \| null` | No | `'public:npmjs'` | Pass `null` to disable upstream external connections (isolated/air-gapped registries). |
| `encryptionKey` | `kms.IKey` | No | AWS-managed KMS key | Optional customer-managed KMS key ARN applied to the CodeArtifact domain. |
| `description` | `string` | No | `'IaC-managed private npm registry for build-once SPA and component packages.'` | Repository description metadata. |

**Exported Properties & CfnOutputs:** `domain`, `repository`, `readPolicy`, `publishPolicy`; CloudFormation outputs `CodeArtifactDomainName`, `CodeArtifactRepositoryName`, `CodeArtifactRepositoryArn`.

---

## Vendor-Neutral SPA Hosting Contract

`resolveSpaHostPolicy(spec: SpaHostingSpec)` and `CLOUD_SPA_ADAPTER_MAP` (`src/cloud/cloudHostContract.ts`) model static hosting policies independent of AWS:

| `SpaHostingSpec` Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `appName` *(req)* / `environment` *(req)* | `string` | — | App and environment identifiers (`prd`/`prod`/`production` → `isProduction: true`). |
| `provider` | `'aws' \| 'gcp' \| 'cloudflare' \| 'heroku' \| 'github-pages' \| 'self-hosted'` | `'aws'` | Target provider mapped in `CLOUD_SPA_ADAPTER_MAP`. |
| `previewPrefix` / `releasePrefix` | `string` | `'previews'` / `'releases'` | Normalized subpath roots. |
| `previewRetentionDays` / `noncurrentVersionExpirationDays` | `number` | `14`/`7` and `30`/`14` | Free-tier-aware lifecycle expirations (`abortMultipartUploadDays` is always `1`). |
| `enforcePreviewNoIndex` | `boolean` | `true` | Requires `X-Robots-Tag: noindex, nofollow` on ephemeral previews. |
| `retainOnDestroy` | `boolean` | `isProduction` | Whether storage objects survive stack teardown. |

**Package Footprint (`npm pack`):** `17.3 kB` packed (`63.2 kB` unpacked), peer-depending only on `aws-cdk-lib` (`^2.150.0`) and `constructs` (`^10.0.0`).

---

## Where to Go Next

- [Package Walkthrough (`DEMO.md`) →](./DEMO.md)
- [Runnable AWS CDK Stack & Assertions →](../../examples/cdk-app)
- [`@build-once-spa/deploy-cli`](../deploy-cli/README.md) — Deploy & verify against provisioned S3/CloudFront outputs
- [← Platform Monorepo Hub](../../README.md)
