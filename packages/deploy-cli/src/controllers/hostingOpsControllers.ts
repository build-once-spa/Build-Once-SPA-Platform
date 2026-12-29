import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { HOSTING_PROVIDERS, isHostingProviderId } from '../providers/constants.ts';
import { createFirebaseHostingRestClient } from '../providers/firebaseRestClient.ts';
import { executeHostingPlan, resolveHostingProviderAdapter } from '../providers/hostingPlanExecutor.ts';
import { isAgenticKillSwitchActive, openAutoRevertPullRequest, resolveLastLiveVerifiedSha } from '../providers/rollbackOrchestrator.ts';
import type { AutoRevertPrResult } from '../providers/rollbackOrchestrator.ts';
import type { HostingProviderId } from '../providers/types.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { getOptionalFlag } from './flagUtils.ts';

const resolveProviderFromFlags = (event: CliCommandEventWithDeps): HostingProviderId | null => {
  const explicit = getOptionalFlag(event.flags, 'provider');
  if (explicit) return isHostingProviderId(explicit) ? explicit : null;
  if (getOptionalFlag(event.flags, 'site') || getOptionalFlag(event.flags, 'project')) {
    return 'gcp-firebase-hosting';
  }
  return 'aws-s3-cloudfront';
};

const buildProviderOptions = (event: CliCommandEventWithDeps) => {
  const siteId = getOptionalFlag(event.flags, 'site');
  const siteUrl = getOptionalFlag(event.flags, 'site-url');
  const bucketName = getOptionalFlag(event.flags, 'bucket');
  const distributionId = getOptionalFlag(event.flags, 'distribution-id');

  const releasePrefix = getOptionalFlag(event.flags, 'release-prefix');
  const previewPrefix = getOptionalFlag(event.flags, 'preview-prefix');
  const projectId = getOptionalFlag(event.flags, 'project');

  return {
    ...(siteUrl !== undefined ? { siteUrl } : {}),
    ...(bucketName !== undefined ? { bucketName } : {}),
    ...(distributionId !== undefined ? { distributionId } : {}),
    ...(releasePrefix !== undefined ? { releasePrefix } : {}),
    ...(previewPrefix !== undefined ? { previewPrefix } : {}),
    ...(projectId !== undefined ? { projectId } : {}),
    ...(siteId !== undefined ? { siteId } : {}),
  };
};

/** Handles `build-once-spa preview-cleanup` across AWS S3 and GCP Firebase Hosting preview channels. */
export const previewCleanupController = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const provider = resolveProviderFromFlags(event);
  if (!provider) return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, 400);

  const prNumber = typeof event.flags['pr'] === 'string' ? Number(event.flags['pr']) : NaN;
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return createFailedResponse('Invalid Request', 'preview-cleanup requires a positive integer --pr <num>.', 400);
  }

  const plan = resolveHostingProviderAdapter(provider).planPreviewCleanup({ prNumber, ...buildProviderOptions(event) });
  if (!event.flags['dry-run']) executeHostingPlan(plan);
  return createSuccessfulResponse(event.flags['dry-run'] ? 'Preview cleanup plan generated' : 'Preview cleanup executed', plan, 200);
};

/** Handles `build-once-spa rollback` with optional auto-discovery, Firebase REST execution, kill-switch, and auto-revert PR. */
export const rollbackController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  if (!event.flags['dry-run'] && isAgenticKillSwitchActive()) {
    return createFailedResponse('Kill Switch Active', 'AGENTIC_KILL_SWITCH is active; rollback execution halted.', 409);
  }

  const provider = resolveProviderFromFlags(event);
  if (!provider) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, 400);
  }

  const repo = getOptionalFlag(event.flags, 'repo');
  const failedSha = getOptionalFlag(event.flags, 'failed-sha');
  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url');
  let targetReleaseId = getOptionalFlag(event.flags, 'target-release') ?? getOptionalFlag(event.flags, 'target-sha');
  let resolvedFromIssue: number | undefined;

  if (!targetReleaseId && event.flags['auto-last-verified']) {
    if (!repo) return createFailedResponse('Invalid Request', '--auto-last-verified requires --repo <owner/repo>.', 400);
    const found = await resolveLastLiveVerifiedSha({
      repo,
      ...(failedSha !== undefined ? { failedSha } : {}),
      ...(apiBaseUrl !== undefined ? { apiBaseUrl } : {}),
    });
    if (!found) return createFailedResponse('Not Found', `No prior delivery:live-verified SHA found in ${repo}.`, 404);
    targetReleaseId = found.sha;
    resolvedFromIssue = found.issueNumber;
  }

  if (!targetReleaseId) {
    return createFailedResponse('Invalid Request', 'rollback requires --target-release <id>, --target-sha <sha>, or --auto-last-verified.', 400);
  }

  const siteId = getOptionalFlag(event.flags, 'site');
  const plan = resolveHostingProviderAdapter(provider).planRollback({ targetReleaseId, ...buildProviderOptions(event) });

  let restRollback: { readonly versionName: string; readonly releaseName: string } | undefined;
  if (!event.flags['dry-run']) {
    if (event.flags['execute-rest'] && provider === 'gcp-firebase-hosting' && siteId) {
      const firebaseApiUrl = getOptionalFlag(event.flags, 'firebase-api-url');
      const client = createFirebaseHostingRestClient(firebaseApiUrl !== undefined ? { apiBaseUrl: firebaseApiUrl } : {});
      restRollback = await client.rollbackToCommitSha(siteId, targetReleaseId);
    } else {
      executeHostingPlan(plan);
    }
  }

  const verifyUrl = getOptionalFlag(event.flags, 'verify-url');
  let verification: Awaited<ReturnType<typeof event.dependencies.verifyLiveDeployment>> | undefined;
  if (!event.flags['dry-run'] && verifyUrl) {
    verification = await event.dependencies.verifyLiveDeployment({
      url: verifyUrl,
      platform: provider === 'gcp-firebase-hosting' ? 'firebase-hosting' : 'cloudfront',
      expectedSha: targetReleaseId,
      retryAttempts: 6,
      retryDelayMs: 5000,
    });
    if (!verification.ok) {
      return createFailedResponse('Rollback Verification Failed', `Post-rollback origin ${verifyUrl} did not match expected SHA ${targetReleaseId}.`, 422);
    }
  }

  let revertPr: AutoRevertPrResult | undefined;
  if (!event.flags['dry-run'] && event.flags['open-revert-pr'] && repo && failedSha) {
    const rawIssues = getOptionalFlag(event.flags, 'issues');
    const issues = rawIssues ? rawIssues.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const baseBranch = getOptionalFlag(event.flags, 'base-branch');
    const reason = getOptionalFlag(event.flags, 'reason');

    revertPr = await openAutoRevertPullRequest({
      repo,
      failedSha,
      ...(baseBranch !== undefined ? { baseBranch } : {}),
      issues,
      ...(reason !== undefined ? { reason } : {}),
      ...(apiBaseUrl !== undefined ? { apiBaseUrl } : {}),
    });
  }

  return createSuccessfulResponse(
    event.flags['dry-run'] ? 'Rollback plan generated' : 'Rollback executed',
    { ...plan, targetReleaseId, resolvedFromIssue, restRollback, verification, revertPr },
    200,
  );
};
