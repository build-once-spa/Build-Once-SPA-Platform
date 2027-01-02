import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import {
  createGitHubAppTokenProvider,
  formatPriorityScoreMarkdown,
  reconcilePriorityScore,
  resolveBoardSyncPolicy,
  resolvePriorityScorePolicy,
} from '#tracker/index.ts';
import type { ResolvedBoardSyncPolicy } from '#tracker/index.ts';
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

/** Handles `build-once-gov reconcile-priority-score` across configured ProjectV2 boards. */
export const handleReconcilePriorityScore = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'reconcile-priority-score');
  if (blocked) return blocked;

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const cfg = loaded.config.ticketSync;
  const baseBoardPolicy = resolveBoardSyncPolicy(cfg.projectBoard);
  const policy = resolvePriorityScorePolicy(cfg.priorityScore);
  const projectIds = resolveProjectIds(event, baseBoardPolicy);

  if (projectIds.length === 0) {
    return createGovFailure(
      CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG,
      'reconcile-priority-score requires --project-ids <PVT_...>, GOV_PROJECT_IDS, or ticketSync.projectBoard.projectIds/projectId.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }
  if (policy.mode === INVARIANT_RATCHET_MODE.OFF) {
    return createGovSuccess('Priority Score reconciliation disabled (mode=off)', { mode: INVARIANT_RATCHET_MODE.OFF });
  }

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
  const owners = resolveOwners(event, baseBoardPolicy);

  const report = await reconcilePriorityScore({
    projectIds,
    policy,
    ownerLogins: owners,
    dryRun,
    ...(getToken === undefined ? {} : { getToken }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  });

  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const rawText = format === 'markdown' ? formatPriorityScoreMarkdown(report) : undefined;

  if (policy.mode === 'enforce' && !report.ok) {
    const count = dryRun ? report.changesDetected : report.drift.length;
    return createGovFailure(
      'Priority Score Drift',
      `Detected ${count} Priority Score schema/value drift item(s).`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      report,
      rawText,
    );
  }

  const summary = report.ok
    ? `Priority Score clean across ${report.boardsScanned} board(s) and ${report.issuesScanned} issue(s)`
    : `Priority Score ${dryRun ? 'dry-run' : 'reconcile'} detected ${report.changesDetected} change(s), applied ${report.changesApplied}`;
  return createGovSuccess(summary, report, HTTP_STATUS.OK, rawText);
};
