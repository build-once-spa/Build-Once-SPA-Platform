import fs from 'node:fs/promises';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  assertValidWorkloadSpec,
  compileK8sManifests,
  createInMemorySsaClient,
  executeSsaApply,
  formatSsaConflictSummary,
  WorkloadSpecError,
  type K8sNamespaceReaperClient,
  type WorkloadSpec,
} from '@build-once-spa/k8s-paas';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { applyK8sPreviewEnvironment, reapK8sPreviewEnvironments } from '../deploy/previewEnvironments.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const readWorkloadSpec = async (event: CliCommandEventWithDeps): Promise<WorkloadSpec | undefined> => {
  const specPath = getOptionalFlag(event.flags, 'spec') ?? getOptionalFlag(event.flags, 'file');
  const inlineJson = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.JSON);
  const channel = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.CHANNEL);
  if (inlineJson !== undefined) {
    return assertValidWorkloadSpec(JSON.parse(inlineJson), channel ? { channel } : {});
  }
  if (specPath !== undefined) {
    const raw = await fs.readFile(path.resolve(event.cwd, specPath), 'utf8');
    return assertValidWorkloadSpec(JSON.parse(raw), channel ? { channel } : {});
  }
  return undefined;
};

const parseAction = (event: CliCommandEventWithDeps): string | undefined =>
  event.command.startsWith('k8s-') ? event.command.slice('k8s-'.length) : getOptionalFlag(event.flags, 'action');

const EMPTY_DRY_RUN_REAPER_CLIENT: K8sNamespaceReaperClient = {
  async listNamespaces() { return []; },
  async deleteNamespace() { return 'not-found'; },
};

const handlePlanOrApply = async (event: CliCommandEventWithDeps, action: 'plan' | 'apply'): Promise<CliResponseEnvelope> => {
  const spec = await readWorkloadSpec(event);
  if (!spec) return createFailedResponse('Invalid Request', `k8s ${action} requires --spec <path> or --json <payload>.`, HTTP_STATUS.BAD_REQUEST);

  const channel = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.CHANNEL);
  const environment = getOptionalFlag(event.flags, 'env');
  const namespace = getOptionalFlag(event.flags, 'namespace');
  const compiled = compileK8sManifests(spec, {
    ...(channel !== undefined ? { channel } : {}),
    ...(environment !== undefined ? { environment } : {}),
    ...(namespace !== undefined ? { namespace } : {}),
  });
  if (action === 'plan') return createSuccessfulResponse('Kubernetes manifests compiled', compiled, HTTP_STATUS.OK);

  const dryRun = event.flags[DEPLOY_CLI_FLAGS.DRY_RUN] === true;
  const client = event.dependencies.k8sSsaClient ?? (dryRun ? createInMemorySsaClient() : undefined);
  if (!client) return createFailedResponse('Missing K8sSsaClient', 'Live k8s apply requires an injected k8sSsaClient or --dry-run.', HTTP_STATUS.BAD_REQUEST);

  const fieldManager = getOptionalFlag(event.flags, 'field-manager');
  const report = await executeSsaApply(compiled, {
    client,
    dryRun,
    force: event.flags[DEPLOY_CLI_FLAGS.FORCE] === true,
    ...(fieldManager !== undefined ? { fieldManager } : {}),
  });
  if (!report.ok) return createFailedResponse('SSA Conflict', formatSsaConflictSummary(report), HTTP_STATUS.CONFLICT);
  return createSuccessfulResponse(dryRun ? 'Kubernetes SSA dry-run passed' : 'Kubernetes manifests applied via SSA', report, HTTP_STATUS.OK);
};

const handlePreview = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const prRaw = event.flags[DEPLOY_CLI_FLAGS.PR];
  const prNumber = typeof prRaw === 'string' ? Number(prRaw) : NaN;
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return createFailedResponse('Invalid Request', 'k8s preview requires a positive integer --pr <num>.', HTTP_STATUS.BAD_REQUEST);
  }

  const dryRun = event.flags[DEPLOY_CLI_FLAGS.DRY_RUN] === true;
  const client = event.dependencies.k8sSsaClient ?? (dryRun ? createInMemorySsaClient() : undefined);
  if (!client) return createFailedResponse('Missing K8sSsaClient', 'Live k8s preview requires an injected k8sSsaClient or --dry-run.', HTTP_STATUS.BAD_REQUEST);

  const spec = await readWorkloadSpec(event);
  const slug = getOptionalFlag(event.flags, 'slug');
  const ttlRaw = getOptionalFlag(event.flags, 'ttl-seconds');
  const ttlSeconds = ttlRaw !== undefined ? Number(ttlRaw) : undefined;
  const now = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.NOW);

  const result = await applyK8sPreviewEnvironment({
    prNumber,
    ...(slug !== undefined ? { slug } : {}),
    ...(ttlSeconds !== undefined ? { ttlSeconds } : {}),
    ...(now !== undefined ? { now } : {}),
    ...(spec !== undefined ? { spec } : {}),
    client,
    dryRun,
    force: event.flags[DEPLOY_CLI_FLAGS.FORCE] === true,
  });

  if (!result.ssaReport.ok) return createFailedResponse('SSA Conflict', formatSsaConflictSummary(result.ssaReport), HTTP_STATUS.CONFLICT);
  return createSuccessfulResponse(dryRun ? 'Ephemeral PR namespace preview dry-run passed' : 'Ephemeral PR namespace provisioned via SSA', result, HTTP_STATUS.OK);
};

const handleReap = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const dryRun = event.flags[DEPLOY_CLI_FLAGS.DRY_RUN] === true;
  const client = event.dependencies.k8sReaperClient ?? (dryRun ? EMPTY_DRY_RUN_REAPER_CLIENT : undefined);
  if (!client) return createFailedResponse('Missing K8sReaperClient', 'Live k8s reap requires an injected k8sReaperClient or --dry-run.', HTTP_STATUS.BAD_REQUEST);

  const prRaw = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.PR);
  const prNumber = prRaw !== undefined ? Number(prRaw) : undefined;
  if (prNumber !== undefined && (!Number.isInteger(prNumber) || prNumber <= 0)) {
    return createFailedResponse('Invalid Request', '--pr must be a positive integer.', HTTP_STATUS.BAD_REQUEST);
  }

  const now = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.NOW);
  const report = await reapK8sPreviewEnvironments({
    client,
    dryRun,
    ...(prNumber !== undefined ? { prNumber } : {}),
    ...(now !== undefined ? { now } : {}),
  });
  return createSuccessfulResponse(dryRun ? 'TTL reaper dry-run completed' : 'TTL reaper completed', report, HTTP_STATUS.OK);
};

/** Handles `build-once-spa k8s <plan|apply|preview|reap>` and `k8s-*` subcommands. */
export const k8sController = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const action = parseAction(event);
  try {
    if (action === 'plan' || action === 'apply') return await handlePlanOrApply(event, action);
    if (action === 'preview') return await handlePreview(event);
    if (action === 'reap') return await handleReap(event);
    return createFailedResponse('Invalid Action', 'k8s requires subcommand <plan|apply|preview|reap>.', HTTP_STATUS.BAD_REQUEST);
  } catch (err) {
    const cause = err instanceof Error ? err.cause : undefined;
    if (err instanceof WorkloadSpecError) return createFailedResponse(err.code, err.message, HTTP_STATUS.BAD_REQUEST, cause);
    return createFailedResponse('K8sError', err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST, cause);
  }
};
