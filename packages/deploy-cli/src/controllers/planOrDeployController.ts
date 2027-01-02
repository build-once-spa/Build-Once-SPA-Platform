import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { HOSTING_PROVIDER_ID, HOSTING_PROVIDERS, isHostingProviderId } from '../providers/constants.ts';
import { executeHostingPlan, resolveHostingProviderAdapter } from '../providers/hostingPlanExecutor.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag, getRequiredFlag } from './flagUtils.ts';

export const planOrDeployController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const mode = getRequiredFlag(event.flags, 'mode');
  const distDir = getRequiredFlag(event.flags, 'dist');
  const providerFlag = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PROVIDER);
  const projectId = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PROJECT);
  const siteId = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.SITE);
  const bucketName = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.BUCKET);

  if (providerFlag && !isHostingProviderId(providerFlag)) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, HTTP_STATUS.BAD_REQUEST);
  }

  const useFirebase = providerFlag === HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING || (!providerFlag && !bucketName && Boolean(projectId || siteId));

  if (!mode || !distDir || (!useFirebase && !bucketName)) {
    const msg = useFirebase
      ? `${event.command} requires --mode and --dist flags.`
      : `${event.command} requires --mode, --dist, and --bucket flags.`;
    return createFailedResponse('Invalid Request', msg, HTTP_STATUS.BAD_REQUEST);
  }

  if (mode !== 'preview' && mode !== 'release') {
    return createFailedResponse('Invalid Request', '--mode must be "preview" or "release".', HTTP_STATUS.BAD_REQUEST);
  }

  const siteUrl = getOptionalFlag(event.flags, 'site-url');
  const expires = getOptionalFlag(event.flags, 'expires');
  const releaseId = getOptionalFlag(event.flags, 'release-id');
  const distributionId = getOptionalFlag(event.flags, 'distribution-id');

  const previewPrefix = getOptionalFlag(event.flags, 'preview-prefix');
  const releasePrefix = getOptionalFlag(event.flags, 'release-prefix');
  const prRaw = event.flags[DEPLOY_CLI_FLAGS.PR];
  const prNumber = typeof prRaw === 'string' ? Number(prRaw) : undefined;

  if (useFirebase) {
    if (!projectId || !siteId) {
      return createFailedResponse('Invalid Request', 'gcp-firebase-hosting requires --project <gcpProjectId> and --site <siteId>.', HTTP_STATUS.BAD_REQUEST);
    }

    const adapter = resolveHostingProviderAdapter(HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING);
    const plan = mode === 'preview'
      ? adapter.planPreview({
        distDir, projectId, siteId, prNumber: Number(prRaw),
        ...(siteUrl !== undefined ? { siteUrl } : {}),
        ...(expires !== undefined ? { expires } : {}),
      })
      : adapter.planRelease({
        distDir, projectId, siteId, releaseId: releaseId ?? 'latest',
        ...(siteUrl !== undefined ? { siteUrl } : {}),
      });

    if (event.command === 'plan' || event.flags[DEPLOY_CLI_FLAGS.DRY_RUN]) {
      return createSuccessfulResponse('Deploy plan generated', plan, HTTP_STATUS.OK);
    }

    executeHostingPlan(plan);
    return createSuccessfulResponse('Deploy plan executed', plan, HTTP_STATUS.OK);
  }

  if (!bucketName) {
    return createFailedResponse('Invalid Request', `${event.command} requires --bucket flag.`, HTTP_STATUS.BAD_REQUEST);
  }

  const plan = event.dependencies.buildDeployPlan({
    mode, distDir, bucketName,
    ...(prNumber !== undefined ? { prNumber } : {}),
    ...(releaseId !== undefined ? { releaseId } : {}),
    ...(distributionId !== undefined ? { distributionId } : {}),
    ...(siteUrl !== undefined ? { siteUrl } : {}),
    ...(previewPrefix !== undefined ? { previewPrefix } : {}),
    ...(releasePrefix !== undefined ? { releasePrefix } : {}),
  });

  if (event.command === 'plan' || event.flags[DEPLOY_CLI_FLAGS.DRY_RUN]) {
    return createSuccessfulResponse('Deploy plan generated', plan, HTTP_STATUS.OK);
  }

  event.dependencies.executeDeployPlan(plan);
  return createSuccessfulResponse('Deploy plan executed', plan, HTTP_STATUS.OK);
};
