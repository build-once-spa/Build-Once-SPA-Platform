import type { VersionManifest } from '../manifest.ts';
import type { VerificationCheckResult } from '../verifyDeployment.ts';
import { checkVersionManifest } from './probes.ts';
import type { VersionManifestRetryInput } from './types.ts';

/** Default delay in milliseconds between CDN propagation manifest verification retries. */
export const DEFAULT_VERIFY_RETRY_DELAY_MS = 5000;

/** Hard upper bound on manifest polling attempts to keep CI verification bounded. */
export const MAX_VERIFY_RETRY_ATTEMPTS = 20;

const delayMs = (ms: number): Promise<void> => {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

export const checkVersionManifestWithRetry = async ({
  targetUrl,
  expectedSha,
  requestHeaders,
  retryAttempts = 1,
  retryDelayMs = DEFAULT_VERIFY_RETRY_DELAY_MS,
}: VersionManifestRetryInput): Promise<{
  check: VerificationCheckResult;
  manifest?: VersionManifest;
}> => {
  const maxAttempts = Math.min(
    MAX_VERIFY_RETRY_ATTEMPTS,
    Math.max(1, Math.trunc(retryAttempts)),
  );
  const boundedDelay = Math.max(0, Math.trunc(retryDelayMs));

  let lastOutcome: { check: VerificationCheckResult; manifest?: VersionManifest } | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    lastOutcome = await checkVersionManifest({
      targetUrl,
      ...(expectedSha !== undefined ? { expectedSha } : {}),
      requestHeaders,
    });
    if (lastOutcome.check.ok) {
      if (attempt === 1) return lastOutcome;

      return {
        ...(lastOutcome.manifest !== undefined ? { manifest: lastOutcome.manifest } : {}),
        check: {
          ...lastOutcome.check,
          detail: `${lastOutcome.check.detail} (attempt ${attempt}/${maxAttempts})`,
        },
      };
    }

    if (attempt < maxAttempts && boundedDelay > 0) {
      await delayMs(boundedDelay);
    }
  }

  const finalOutcome = lastOutcome ?? {
    check: {
      name: 'version-manifest',
      ok: false,
      detail: `Failed to fetch version manifest from ${targetUrl}version.json`,
    },
  };

  if (maxAttempts === 1) return finalOutcome;

  return {
    ...(finalOutcome.manifest !== undefined ? { manifest: finalOutcome.manifest } : {}),
    check: {
      ...finalOutcome.check,
      detail: `${finalOutcome.check.detail} (after ${maxAttempts} attempts)`,
    },
  };
};
