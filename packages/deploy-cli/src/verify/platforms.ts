import type { VerifyPlatform } from './types.ts';

/** Canonical list of `--platform` values accepted by `verifyLiveDeployment` and the `verify` CLI. */
export const VERIFY_PLATFORMS: readonly VerifyPlatform[] = [
  'cloudfront',
  'github-pages',
  'cloudflare-pages',
  'netlify',
  'firebase-hosting',
];
