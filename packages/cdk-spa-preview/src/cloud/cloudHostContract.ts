import { DEFAULT_RELEASE_PREFIX } from '@build-once-spa/contracts/env';
import {
  CLOUD_PROVIDER_ID,
  isCloudProviderId,
  type CloudProviderId,
} from './cloudProviderEnums.ts';

export { CLOUD_PROVIDER_ID, isCloudProviderId };
export type { CloudProviderId };

/** Vendor-neutral static SPA hosting and lifecycle contract shared across cloud IaC adapters. */
export interface SpaHostingSpec {
  readonly appName: string;
  readonly environment: string;
  readonly provider?: CloudProviderId;
  readonly previewPrefix?: string;
  readonly releasePrefix?: string;
  readonly previewRetentionDays?: number;
  readonly noncurrentVersionExpirationDays?: number;
  readonly enforcePreviewNoIndex?: boolean;
  readonly retainOnDestroy?: boolean;
}

/** Normalized, free-tier-aware hosting policy derived from a vendor-neutral `SpaHostingSpec`. */
export interface ResolvedSpaHostPolicy {
  readonly appName: string;
  readonly environment: string;
  readonly provider: CloudProviderId;
  readonly isProduction: boolean;
  readonly previewPrefix: string;
  readonly releasePrefix: string;
  readonly previewRetentionDays: number;
  readonly noncurrentVersionExpirationDays: number;
  readonly abortMultipartUploadDays: number;
  readonly enforcePreviewNoIndex: boolean;
  readonly retainOnDestroy: boolean;
}

/** High-level primitive mapping showing how each cloud fulfills the build-once SPA contract. */
export interface CloudSpaAdapterSummary {
  readonly objectStore: string;
  readonly edgeRouter: string;
  readonly previewGate: string;
}

/** Reference provider mapping for the vendor-neutral RFC-002 SPA delivery contract. */
export const CLOUD_SPA_ADAPTER_MAP: Readonly<Record<CloudProviderId, CloudSpaAdapterSummary>> =
  Object.freeze({
    aws: {
      objectStore: 'Amazon S3 (BLOCK_ALL + Lifecycle)',
      edgeRouter: 'Amazon CloudFront OAC + JS 2.0 Function',
      previewGate: 'Signed preview cookie + X-Robots-Tag: noindex',
    },
    gcp: {
      objectStore: 'Google Cloud Storage (Uniform Access + Lifecycle)',
      edgeRouter: 'Cloud CDN + URL Map / Load Balancer',
      previewGate: 'Identity-Aware Proxy (IAP) + custom header',
    },
    cloudflare: {
      objectStore: 'Cloudflare R2 / Pages Asset Store',
      edgeRouter: 'Cloudflare Workers / Pages Routing',
      previewGate: 'Cloudflare Access + Worker header injection',
    },
    heroku: {
      objectStore: 'Slug / Container Static Assets + S3/R2',
      edgeRouter: 'Nginx / Caddy / Express static router',
      previewGate: 'Edge auth middleware + X-Robots-Tag: noindex',
    },
    'github-pages': {
      objectStore: 'GitHub Pages Artifact Store',
      edgeRouter: 'GitHub Pages CDN + 404.html SPA fallback',
      previewGate: 'Public portfolio hosting ($0/mo)',
    },
    'self-hosted': {
      objectStore: 'Local Disk / MinIO Object Store',
      edgeRouter: 'Caddy / Nginx Reverse Proxy',
      previewGate: 'Proxy auth + X-Robots-Tag: noindex',
    },
  });

/**
 * Resolves free-tier-aware retention, prefix normalization, and teardown policy
 * from a vendor-neutral `SpaHostingSpec` (consumed by AWS CDK and future cloud adapters).
 */
export const resolveSpaHostPolicy = (spec: SpaHostingSpec): ResolvedSpaHostPolicy => {
  const isProduction = ['prd', 'prod', 'production'].includes(
    spec.environment.toLowerCase(),
  );
  const previewPrefix = (spec.previewPrefix ?? 'previews').replace(/^\/+|\/+$/g, '');
  const releasePrefix = (spec.releasePrefix ?? DEFAULT_RELEASE_PREFIX).replace(/^\/+|\/+$/g, '');

  return Object.freeze({
    appName: spec.appName,
    environment: spec.environment,
    provider: spec.provider ?? CLOUD_PROVIDER_ID.AWS,
    isProduction,
    previewPrefix,
    releasePrefix,
    previewRetentionDays: spec.previewRetentionDays ?? (isProduction ? 14 : 7),
    noncurrentVersionExpirationDays:
      spec.noncurrentVersionExpirationDays ?? (isProduction ? 30 : 14),
    abortMultipartUploadDays: 1,
    enforcePreviewNoIndex: spec.enforcePreviewNoIndex ?? true,
    retainOnDestroy: spec.retainOnDestroy ?? isProduction,
  });
};
