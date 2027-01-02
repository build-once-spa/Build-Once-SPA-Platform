import type { VerifyPlatform } from './types.ts';

/** Canonical `--platform` identifiers accepted by `verifyLiveDeployment` and the `verify` CLI. */
export const VERIFY_PLATFORM = /*#__PURE__*/ Object.freeze({
  CLOUDFRONT: 'cloudfront',
  GITHUB_PAGES: 'github-pages',
  CLOUDFLARE_PAGES: 'cloudflare-pages',
  NETLIFY: 'netlify',
  FIREBASE_HOSTING: 'firebase-hosting',
} as const);

/** Canonical list of `--platform` values accepted by `verifyLiveDeployment` and the `verify` CLI. */
export const VERIFY_PLATFORMS: readonly VerifyPlatform[] = [
  VERIFY_PLATFORM.CLOUDFRONT,
  VERIFY_PLATFORM.GITHUB_PAGES,
  VERIFY_PLATFORM.CLOUDFLARE_PAGES,
  VERIFY_PLATFORM.NETLIFY,
  VERIFY_PLATFORM.FIREBASE_HOSTING,
];
