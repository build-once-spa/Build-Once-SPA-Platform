import type { HostingProviderId } from './types.ts';

/** Supported built-in static hosting and preview channel provider adapters. */
export const HOSTING_PROVIDERS = ['aws-s3-cloudfront', 'gcp-firebase-hosting'] as const;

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
