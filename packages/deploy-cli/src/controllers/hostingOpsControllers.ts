import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { HOSTING_PROVIDER_ID, HOSTING_PROVIDERS, isHostingProviderId } from '../providers/constants.ts';
import { createFirebaseHostingRestClient } from '../providers/firebaseRestClient.ts';
import { executeHostingPlan, resolveHostingProviderAdapter } from '../providers/hostingPlanExecutor.ts';
import { isAgenticKillSwitchActive, openAutoRevertPullRequest, resolveLastLiveVerifiedSha } from '../providers/rollbackOrchestrator.ts';
import type { AutoRevertPrResult } from '../providers/rollbackOrchestrator.ts';
import type { HostingProviderId } from '../providers/types.ts';
import { VERIFY_PLATFORM } from '../verify/platforms.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const resolveProviderFromFlags = (event: CliCommandEventWithDeps): HostingProviderId | null => {
  const explicit = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PROVIDER);
  if (explicit) return isHostingProviderId(explicit) ? explicit : null;
  if (getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.SITE) || getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PROJECT)) {
    return HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING;
  }
  return HOSTING_PROVIDER_ID.AWS_S3_CLOUDFRONT;
};

const buildProviderOptions = (event: CliCommandEventWithDeps) => {
  const siteId = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.SITE);
  const siteUrl = getOptionalFlag(event.flags, 'site-url');
  const bucketName = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.BUCKET);
  const distributionId = getOptionalFlag(event.flags, 'distribution-id');

  const releasePrefix = getOptionalFlag(event.flags, 'release-prefix');
  const previewPrefix = getOptionalFlag(event.flags, 'preview-prefix');
  const projectId = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PROJECT);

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
  if (!provider) return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, HTTP_STATUS.BAD_REQUEST);

  const prRaw = event.flags[DEPLOY_CLI_FLAGS.PR];
  const prNumber = typeof prRaw === 'string' ? Number(prRaw) : NaN;
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return createFailedResponse('Invalid Request', 'preview-cleanup requires a positive integer --pr <num>.', HTTP_STATUS.BAD_REQUEST);
  }

  const dryRun = Boolean(event.flags[DEPLOY_CLI_FLAGS.DRY_RUN]);
  const plan = resolveHostingProviderAdapter(provider).planPreviewCleanup({ prNumber, ...buildProviderOptions(event) });
  if (!dryRun) executeHostingPlan(plan);
  return createSuccessfulResponse(dryRun ? 'Preview cleanup plan generated' : 'Preview cleanup executed', plan, HTTP_STATUS.OK);
};

/** Handles `build-once-spa rollback` with optional auto-discovery, Firebase REST execution, kill-switch, and auto-revert PR. */
export const rollbackController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const dryRun = Boolean(event.flags[DEPLOY_CLI_FLAGS.DRY_RUN]);
  if (!dryRun && isAgenticKillSwitchActive()) {
    return createFailedResponse('Kill Switch Active', 'AGENTIC_KILL_SWITCH is active; rollback execution halted.', HTTP_STATUS.CONFLICT);
  }

  const provider = resolveProviderFromFlags(event);
  if (!provider) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, HTTP_STATUS.BAD_REQUEST);
  }

  const repo = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.REPO);
  const failedSha = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.FAILED_SHA);
  const apiBaseUrl = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.API_BASE_URL);
  let targetReleaseId = getOptionalFlag(event.flags, 'target-release') ?? getOptionalFlag(event.flags, 'target-sha');
  let resolvedFromIssue: number | undefined;

  if (!targetReleaseId && event.flags['auto-last-verified']) {
    if (!repo) return createFailedResponse('Invalid Request', '--auto-last-verified requires --repo <owner/repo>.', HTTP_STATUS.BAD_REQUEST);
    const found = await resolveLastLiveVerifiedSha({
      repo,
      ...(failedSha !== undefined ? { failedSha } : {}),
      ...(apiBaseUrl !== undefined ? { apiBaseUrl } : {}),
    });
    if (!found) return createFailedResponse('Not Found', `No prior delivery:live-verified SHA found in ${repo}.`, HTTP_STATUS.NOT_FOUND);
    targetReleaseId = found.sha;
    resolvedFromIssue = found.issueNumber;
  }

  if (!targetReleaseId) {
    return createFailedResponse('Invalid Request', 'rollback requires --target-release <id>, --target-sha <sha>, or --auto-last-verified.', HTTP_STATUS.BAD_REQUEST);
  }

  const siteId = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.SITE);
  const plan = resolveHostingProviderAdapter(provider).planRollback({ targetReleaseId, ...buildProviderOptions(event) });

  let restRollback: { readonly versionName: string; readonly releaseName: string } | undefined;
  if (!dryRun) {
    if (event.flags['execute-rest'] && provider === HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING && siteId) {
      const firebaseApiUrl = getOptionalFlag(event.flags, 'firebase-api-url');
      const client = createFirebaseHostingRestClient(firebaseApiUrl !== undefined ? { apiBaseUrl: firebaseApiUrl } : {});
      restRollback = await client.rollbackToCommitSha(siteId, targetReleaseId);
    } else {
      executeHostingPlan(plan);
    }
  }

  const verifyUrl = getOptionalFlag(event.flags, 'verify-url');
  let verification: Awaited<ReturnType<typeof event.dependencies.verifyLiveDeployment>> | undefined;
  if (!dryRun && verifyUrl) {
    verification = await event.dependencies.verifyLiveDeployment({
      url: verifyUrl,
      platform: provider === HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING ? VERIFY_PLATFORM.FIREBASE_HOSTING : VERIFY_PLATFORM.CLOUDFRONT,
      expectedSha: targetReleaseId,
      retryAttempts: 6,
      retryDelayMs: 5000,
    });
    if (!verification.ok) {
      return createFailedResponse('Rollback Verification Failed', `Post-rollback origin ${verifyUrl} did not match expected SHA ${targetReleaseId}.`, HTTP_STATUS.UNPROCESSABLE_ENTITY);
    }
  }

  let revertPr: AutoRevertPrResult | undefined;
  if (!dryRun && event.flags['open-revert-pr'] && repo && failedSha) {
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
    dryRun ? 'Rollback plan generated' : 'Rollback executed',
    {
      ...plan,
      targetReleaseId,
      resolvedFromIssue,
      restRollback,
      verification,
      revertPr,
    },
    HTTP_STATUS.OK,
  );
};
