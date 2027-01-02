import type { HostingProviderId } from './types.ts';

/** Canonical built-in static hosting and preview channel provider identifiers. */
export const HOSTING_PROVIDER_ID = Object.freeze({
  AWS_S3_CLOUDFRONT: 'aws-s3-cloudfront',
  GCP_FIREBASE_HOSTING: 'gcp-firebase-hosting',
} as const);

/** Supported built-in static hosting and preview channel provider adapters. */
export const HOSTING_PROVIDERS = [
  HOSTING_PROVIDER_ID.AWS_S3_CLOUDFRONT,
  HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,
] as const;

/** Canonical root-relative SPA entrypoint and version manifest artifact paths. */
export const DEPLOY_ARTIFACT_PATHS = Object.freeze({
  INDEX_HTML: '/index.html',
  VERSION_JSON: '/version.json',
} as const);

/** Canonical AWS CLI service subcommands invoked by S3/CloudFront deploy plans. */
export const AWS_CLI_SERVICES = Object.freeze({
  S3: 's3',
  CLOUDFRONT: 'cloudfront',
} as const);

/** Verified Firebase Hosting Spark (free tier) project-level quota bounds (2026-12 official docs). */
export const FIREBASE_SPARK_QUOTAS = {
  maxStorageBytes: 10 * 1024 * 1024 * 1024,
  maxSingleFileBytes: 2 * 1024 * 1024 * 1024,
  dailyTransferBytes: 360 * 1024 * 1024,
  defaultPreviewExpires: '14d',
  defaultPreviewTtlSeconds: 14 * 24 * 60 * 60,
} as const;

/** Type guard verifying a string is a supported `HostingProviderId`. */
export const isHostingProviderId = (value: string): value is HostingProviderId => {
  return HOSTING_PROVIDERS.some((provider) => provider === value);
};
