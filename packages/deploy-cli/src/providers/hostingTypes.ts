/** Supported built-in static hosting and preview channel provider adapters. */
export const HOSTING_PROVIDERS = ['aws-s3-cloudfront', 'gcp-firebase-hosting'] as const;
export type HostingProviderId = (typeof HOSTING_PROVIDERS)[number];

/** Verified Firebase Hosting Spark (free tier) project-level quota bounds (2026-12 official docs). */
export const FIREBASE_SPARK_QUOTAS = {
  maxStorageBytes: 10 * 1024 * 1024 * 1024,
  maxSingleFileBytes: 2 * 1024 * 1024 * 1024,
  dailyTransferBytes: 360 * 1024 * 1024,
  defaultPreviewExpires: '14d',
  defaultPreviewTtlSeconds: 14 * 24 * 60 * 60,
} as const;

/** Single argv-based CLI invocation step (shell-injection-safe, zero shell interpolation). */
export interface ProviderCommandStep {
  readonly description: string;
  readonly command: 'aws' | 'npx';
  readonly args: readonly string[];
}

/** Input specification for deploying an immutable production release via a `HostingProviderAdapter`. */
export interface HostingReleaseSpec {
  readonly distDir: string;
  readonly releaseId: string;
  readonly siteUrl?: string;
  readonly bucketName?: string;
  readonly distributionId?: string;
  readonly releasePrefix?: string;
  readonly projectId?: string;
  readonly siteId?: string;
}

/** Input specification for deploying an isolated ephemeral PR preview channel/subpath. */
export interface HostingPreviewSpec {
  readonly distDir: string;
  readonly prNumber: number;
  readonly siteUrl?: string;
  readonly bucketName?: string;
  readonly distributionId?: string;
  readonly previewPrefix?: string;
  readonly projectId?: string;
  readonly siteId?: string;
  readonly expires?: string;
}

/** Input specification for tearing down an ephemeral PR preview channel/subpath on PR close. */
export interface HostingPreviewCleanupSpec {
  readonly prNumber: number;
  readonly bucketName?: string;
  readonly previewPrefix?: string;
  readonly projectId?: string;
  readonly siteId?: string;
}

/** Input specification for rolling back a live production origin to a previously verified release/SHA. */
export interface HostingRollbackSpec {
  readonly targetReleaseId: string;
  readonly siteUrl?: string;
  readonly bucketName?: string;
  readonly distributionId?: string;
  readonly releasePrefix?: string;
  readonly projectId?: string;
  readonly siteId?: string;
}

/** Provider-agnostic deployment, preview, cleanup, or rollback execution plan. */
export interface HostingExecutionPlan {
  readonly provider: HostingProviderId;
  readonly operation: 'release' | 'preview' | 'preview-cleanup' | 'rollback';
  readonly targetUrl?: string;
  readonly manifestUrl?: string;
  readonly invalidationPaths: readonly string[];
  readonly steps: readonly ProviderCommandStep[];
}

/** Result of evaluating static artifact sizes against Firebase Hosting Spark free-tier quotas. */
export interface SparkQuotaEvaluation {
  readonly ok: boolean;
  readonly totalBytes: number;
  readonly maxFileBytes: number;
  readonly violations: readonly string[];
}

/** Canonical RFC-002 Chapter 02 provider-agnostic Hosting & Preview Channel adapter port. */
export interface HostingProviderAdapter {
  readonly provider: HostingProviderId;
  planRelease(spec: HostingReleaseSpec): HostingExecutionPlan;
  planPreview(spec: HostingPreviewSpec): HostingExecutionPlan;
  planPreviewCleanup(spec: HostingPreviewCleanupSpec): HostingExecutionPlan;
  planRollback(spec: HostingRollbackSpec): HostingExecutionPlan;
}

/** Type guard verifying a string is a supported `HostingProviderId`. */
export function isHostingProviderId(value: string): value is HostingProviderId {
  return (HOSTING_PROVIDERS as readonly string[]).includes(value);
}
