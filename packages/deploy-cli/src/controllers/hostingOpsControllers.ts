import { createFailedResponse, createSuccessfulResponse } from '../constants/index.ts';
import {
  HOSTING_PROVIDERS,
  executeHostingPlan,
  isHostingProviderId,
  resolveHostingProviderAdapter,
} from '../providers/index.ts';
import type { HostingProviderId } from '../providers/index.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/index.ts';
import { getOptionalFlag } from './flagUtils.ts';

function resolveProviderFromFlags(event: CliCommandEventWithDeps): HostingProviderId | null {
  const explicit = getOptionalFlag(event.flags, 'provider');
  if (explicit) return isHostingProviderId(explicit) ? explicit : null;
  if (getOptionalFlag(event.flags, 'site') || getOptionalFlag(event.flags, 'project')) {
    return 'gcp-firebase-hosting';
  }
  return 'aws-s3-cloudfront';
}

/** Handles `build-once-spa preview-cleanup` across AWS S3 and GCP Firebase Hosting preview channels. */
export async function previewCleanupController(
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> {
  const provider = resolveProviderFromFlags(event);
  if (!provider) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, 400);
  }

  const prNumber = typeof event.flags.pr === 'string' ? Number(event.flags.pr) : NaN;
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return createFailedResponse('Invalid Request', 'preview-cleanup requires a positive integer --pr <num>.', 400);
  }

  const adapter = resolveHostingProviderAdapter(provider);
  const plan = adapter.planPreviewCleanup({
    prNumber,
    bucketName: getOptionalFlag(event.flags, 'bucket'),
    previewPrefix: getOptionalFlag(event.flags, 'preview-prefix'),
    projectId: getOptionalFlag(event.flags, 'project'),
    siteId: getOptionalFlag(event.flags, 'site'),
  });

  if (!event.flags['dry-run']) executeHostingPlan(plan);
  return createSuccessfulResponse(event.flags['dry-run'] ? 'Preview cleanup plan generated' : 'Preview cleanup executed', plan, 200);
}

/** Handles `build-once-spa rollback` to restore a previously verified release across hosting providers. */
export async function rollbackController(
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> {
  const provider = resolveProviderFromFlags(event);
  if (!provider) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, 400);
  }

  const targetReleaseId = getOptionalFlag(event.flags, 'target-release') ?? getOptionalFlag(event.flags, 'target-sha');
  if (!targetReleaseId) {
    return createFailedResponse('Invalid Request', 'rollback requires --target-release <id> or --target-sha <sha>.', 400);
  }

  const adapter = resolveHostingProviderAdapter(provider);
  const plan = adapter.planRollback({
    targetReleaseId,
    siteUrl: getOptionalFlag(event.flags, 'site-url'),
    bucketName: getOptionalFlag(event.flags, 'bucket'),
    distributionId: getOptionalFlag(event.flags, 'distribution-id'),
    releasePrefix: getOptionalFlag(event.flags, 'release-prefix'),
    projectId: getOptionalFlag(event.flags, 'project'),
    siteId: getOptionalFlag(event.flags, 'site'),
  });

  if (!event.flags['dry-run']) executeHostingPlan(plan);
  return createSuccessfulResponse(event.flags['dry-run'] ? 'Rollback plan generated' : 'Rollback executed', plan, 200);
}
