import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { HOSTING_PROVIDERS, isHostingProviderId } from '../providers/constants.ts';
import { executeHostingPlan, resolveHostingProviderAdapter } from '../providers/hostingPlanExecutor.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { getOptionalFlag, getRequiredFlag } from './flagUtils.ts';

export const planOrDeployController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const mode = getRequiredFlag(event.flags, 'mode');
  const distDir = getRequiredFlag(event.flags, 'dist');
  const providerFlag = getOptionalFlag(event.flags, 'provider');
  const projectId = getOptionalFlag(event.flags, 'project');
  const siteId = getOptionalFlag(event.flags, 'site');
  const bucketName = getOptionalFlag(event.flags, 'bucket');

  if (providerFlag && !isHostingProviderId(providerFlag)) {
    return createFailedResponse('Invalid Provider', `--provider must be one of ${HOSTING_PROVIDERS.join('|')}.`, 400);
  }

  const useFirebase = providerFlag === 'gcp-firebase-hosting' || (!providerFlag && !bucketName && Boolean(projectId || siteId));

  if (!mode || !distDir || (!useFirebase && !bucketName)) {
    const msg = useFirebase
      ? `${event.command} requires --mode and --dist flags.`
      : `${event.command} requires --mode, --dist, and --bucket flags.`;
    return createFailedResponse('Invalid Request', msg, 400);
  }

  if (mode !== 'preview' && mode !== 'release') {
    return createFailedResponse('Invalid Request', '--mode must be "preview" or "release".', 400);
  }

  const siteUrl = getOptionalFlag(event.flags, 'site-url');
  const expires = getOptionalFlag(event.flags, 'expires');
  const releaseId = getOptionalFlag(event.flags, 'release-id');
  const distributionId = getOptionalFlag(event.flags, 'distribution-id');

  const previewPrefix = getOptionalFlag(event.flags, 'preview-prefix');
  const releasePrefix = getOptionalFlag(event.flags, 'release-prefix');
  const prNumber = typeof event.flags['pr'] === 'string' ? Number(event.flags['pr']) : undefined;

  if (useFirebase) {
    if (!projectId || !siteId) {
      return createFailedResponse('Invalid Request', 'gcp-firebase-hosting requires --project <gcpProjectId> and --site <siteId>.', 400);
    }

    const adapter = resolveHostingProviderAdapter('gcp-firebase-hosting');
    const plan = mode === 'preview'
      ? adapter.planPreview({
          distDir, projectId, siteId, prNumber: Number(event.flags['pr']),
          ...(siteUrl !== undefined ? { siteUrl } : {}),
          ...(expires !== undefined ? { expires } : {}),
        })
      : adapter.planRelease({
          distDir, projectId, siteId, releaseId: releaseId ?? 'latest',
          ...(siteUrl !== undefined ? { siteUrl } : {}),
        });

    if (event.command === 'plan' || event.flags['dry-run']) {
      return createSuccessfulResponse('Deploy plan generated', plan, 200);
    }

    executeHostingPlan(plan);
    return createSuccessfulResponse('Deploy plan executed', plan, 200);
  }

  if (!bucketName) {
    return createFailedResponse('Invalid Request', `${event.command} requires --bucket flag.`, 400);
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

  if (event.command === 'plan' || event.flags['dry-run']) {
    return createSuccessfulResponse('Deploy plan generated', plan, 200);
  }

  event.dependencies.executeDeployPlan(plan);
  return createSuccessfulResponse('Deploy plan executed', plan, 200);
};
