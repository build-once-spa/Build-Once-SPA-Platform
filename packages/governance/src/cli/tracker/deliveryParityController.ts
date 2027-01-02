import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  createGitHubAppTokenProvider,
  formatDeliveryParityMarkdown,
  reconcileDeliveryParity,
  resolveBoardSyncPolicy,
} from '#tracker/index.ts';
import type { ResolvedBoardSyncPolicy } from '#tracker/index.ts';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const resolveProjectIds = (event: GovernanceCliEvent, policy: ResolvedBoardSyncPolicy): readonly string[] => {
  const fromFlag = getCsvFlag(event.flags, 'project-ids');
  if (fromFlag && fromFlag.length > 0) return fromFlag;
  const fromEnv = (event.services.resolveEnv('GOV_PROJECT_IDS') ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (fromEnv.length > 0) return fromEnv;
  return policy.projectIds;
};

const resolveOwners = (event: GovernanceCliEvent, policy: ResolvedBoardSyncPolicy): readonly string[] => {
  const fromFlag = getCsvFlag(event.flags, 'owners');
  if (fromFlag && fromFlag.length > 0) return fromFlag;
  const fromEnv = (event.services.resolveEnv('GOV_PROJECT_OWNERS') ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : policy.ownerLogins;
};

/** Handles `build-once-gov reconcile-ticket-status` across configured ProjectV2 boards. */
export const handleReconcileTicketStatus = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'reconcile-ticket-status');
  if (blocked) return blocked;

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;

  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const cfg = loaded.config.ticketSync;
  const basePolicy = resolveBoardSyncPolicy(cfg.projectBoard);
  const projectIds = resolveProjectIds(event, basePolicy);

  if (projectIds.length === 0) {
    return createGovFailure(
      CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG,
      'reconcile-ticket-status requires --project-ids <PVT_...>, GOV_PROJECT_IDS, or ticketSync.projectBoard.projectIds/projectId.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const policy: ResolvedBoardSyncPolicy = {
    ...basePolicy,
    projectIds,
    ownerLogins: resolveOwners(event, basePolicy),
  };

  const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
  const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv(GOV_ENV_VAR.APP_ID);
  const appKey = event.services.resolveEnv(GOV_ENV_VAR.APP_PRIVATE_KEY);

  const getToken = !explicitToken && appId && appKey
    ? createGitHubAppTokenProvider({
      appId,
      privateKeyPem: appKey,
      apiBaseUrl,
      timeoutMs: cfg.timeoutMs,
    })
    : undefined;

  const fallbackToken = explicitToken ?? event.services.resolveEnv('SYNC_TOKEN')
    ?? event.services.resolveEnv('GH_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');
  const dryRun = Boolean(event.flags['dry-run']);

  const report = await reconcileDeliveryParity({
    projectIds,
    policy,
    dryRun,
    ...(getToken === undefined ? {} : { getToken }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  });

  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const rawText = format === 'markdown' ? formatDeliveryParityMarkdown(report) : undefined;

  if (policy.parityMode === 'enforce' && !report.ok) {
    const count = dryRun ? report.changesDetected : report.drift.length;
    return createGovFailure(
      'Delivery Parity Drift',
      `Detected ${count} delivery label/state/board parity drift item(s).`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      report,
      rawText,
    );
  }

  const summary = report.ok
    ? `Delivery parity clean across ${report.boardsScanned} board(s) and ${report.issuesScanned} issue(s)`
    : `Delivery parity ${dryRun ? 'dry-run' : 'reconcile'} detected ${report.changesDetected} change(s), applied ${report.changesApplied}`;
  return createGovSuccess(summary, report, HTTP_STATUS.OK, rawText);
};
