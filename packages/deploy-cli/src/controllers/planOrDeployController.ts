import {
  createFailedResponse,
  createSuccessfulResponse,
} from '../constants/index.ts';
import {
  HOSTING_PROVIDERS,
  executeHostingPlan,
  isHostingProviderId,
  resolveHostingProviderAdapter,
} from '../providers/index.ts';
import type {
  CliCommandEventWithDeps,
  CliResponseEnvelope,
} from '../types/index.ts';
import { getOptionalFlag, getRequiredFlag } from './flagUtils.ts';

export async function planOrDeployController(
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> {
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

  if (useFirebase) {
    if (!projectId || !siteId) {
      return createFailedResponse('Invalid Request', 'gcp-firebase-hosting requires --project <gcpProjectId> and --site <siteId>.', 400);
    }

    const adapter = resolveHostingProviderAdapter('gcp-firebase-hosting');
    const plan = mode === 'preview'
      ? adapter.planPreview({
          distDir, projectId, siteId, prNumber: Number(event.flags.pr),
          siteUrl: getOptionalFlag(event.flags, 'site-url'), expires: getOptionalFlag(event.flags, 'expires'),
        })
      : adapter.planRelease({
          distDir, projectId, siteId, releaseId: getOptionalFlag(event.flags, 'release-id') ?? 'latest',
          siteUrl: getOptionalFlag(event.flags, 'site-url'),
        });

    if (event.command === 'plan' || event.flags['dry-run']) {
      return createSuccessfulResponse('Deploy plan generated', plan, 200);
    }

    executeHostingPlan(plan);
    return createSuccessfulResponse('Deploy plan executed', plan, 200);
  }

  const plan = event.dependencies.buildDeployPlan({
    mode, distDir, bucketName: bucketName!,
    prNumber: typeof event.flags.pr === 'string' ? Number(event.flags.pr) : undefined,
    releaseId: getOptionalFlag(event.flags, 'release-id'),
    distributionId: getOptionalFlag(event.flags, 'distribution-id'),
    siteUrl: getOptionalFlag(event.flags, 'site-url'),
    previewPrefix: getOptionalFlag(event.flags, 'preview-prefix'),
    releasePrefix: getOptionalFlag(event.flags, 'release-prefix'),
  });

  if (event.command === 'plan' || event.flags['dry-run']) {
    return createSuccessfulResponse('Deploy plan generated', plan, 200);
  }

  event.dependencies.executeDeployPlan(plan);
  return createSuccessfulResponse('Deploy plan executed', plan, 200);
}
