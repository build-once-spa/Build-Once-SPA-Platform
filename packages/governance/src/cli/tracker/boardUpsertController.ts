import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  createGitHubAppTokenProvider,
  DEFAULT_BOARD_UPSERT_OWNERS,
  resolveBoardSyncPolicy,
  upsertIssuesToProjectBoards,
  type BoardUpsertReport,
  type IssueStateFilter,
} from '#tracker/index.ts';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const parseStates = (rawStates: readonly string[] | undefined): readonly IssueStateFilter[] | null => {
  if (!rawStates || rawStates.length === 0) return ['OPEN'];

  const out: IssueStateFilter[] = [];
  for (const raw of rawStates) {
    const upper = raw.trim().toUpperCase();
    if (upper !== 'OPEN' && upper !== 'CLOSED') return null;
    if (!out.includes(upper)) out.push(upper);
  }
  return out;
};

const formatBoardUpsertMarkdown = (report: BoardUpsertReport): string => {
  const lines = [
    `## ProjectV2 Board Auto-Upsert (${report.dryRun ? 'dry-run' : 'apply'})`,
    `- **Discovered repos:** ${report.discoveredRepos}`,
    `- **Scanned issues:** ${report.scannedIssues}`,
    `- **Already on board:** ${report.alreadyOnBoard}`,
    `- **Upserted:** ${report.upserted}`,
    `- **Skipped:** ${report.skipped}`,
  ];
  if (report.errors.length > 0) {
    lines.push('- **Errors:**');
    for (const err of report.errors.slice(0, 20)) lines.push(`  - ${err}`);
  }
  return lines.join('\n');
};

/** Handles `build-once-gov board-upsert` across configured owners, repositories, and ProjectV2 boards. */
export const handleBoardUpsert = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'board-upsert');
  if (blocked) return blocked;

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const cfg = loaded.config.ticketSync;
  const boardPolicy = resolveBoardSyncPolicy(cfg.projectBoard);

  const envProjectIds = (event.services.resolveEnv('GOV_PROJECT_IDS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const projectIds = getCsvFlag(event.flags, 'project-ids') ?? (envProjectIds.length > 0 ? envProjectIds : boardPolicy.projectIds);
  if (projectIds.length === 0) {
    return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'board-upsert requires --project-ids <PVT_...>, GOV_PROJECT_IDS, or ticketSync.projectBoard.projectIds.', HTTP_STATUS.BAD_REQUEST);
  }

  const states = parseStates(getCsvFlag(event.flags, 'states'));
  if (!states) {
    return createGovFailure('Invalid Flag Value', '--states must be OPEN, CLOSED, or OPEN,CLOSED.', HTTP_STATUS.BAD_REQUEST);
  }

  const repos = getCsvFlag(event.flags, 'repos');
  const envOwners = (event.services.resolveEnv('GOV_PROJECT_OWNERS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const explicitOwners = getCsvFlag(event.flags, 'owners') ?? (envOwners.length > 0 ? envOwners : undefined);
  const owners = explicitOwners ?? (repos && repos.length > 0 ? undefined : (boardPolicy.ownerLogins.length > 0 ? boardPolicy.ownerLogins : DEFAULT_BOARD_UPSERT_OWNERS));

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
  const fallbackToken = explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GH_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');

  const since = getOptionalFlag(event.flags, 'since');
  const excludeRepos = getCsvFlag(event.flags, 'exclude-repos');
  const initialStatusFlag = getOptionalFlag(event.flags, 'initial-status');
  const initialStatus = event.flags['no-initial-status'] === true ? false : (initialStatusFlag ?? boardPolicy.backlogStatus);

  const upsertFn = event.services.upsertIssuesToProjectBoards ?? upsertIssuesToProjectBoards;
  const report = await upsertFn({
    projectIds,
    ...(owners === undefined ? {} : { owners }),
    ...(repos === undefined ? {} : { repos }),
    ...(excludeRepos === undefined ? {} : { excludeRepos }),
    includeArchived: Boolean(event.flags['include-archived']),
    states,
    ...(since === undefined ? {} : { since }),
    initialStatus,
    dryRun: Boolean(event.flags['dry-run']),
    ...(getToken === undefined ? {} : { getToken }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  });

  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const rawText = format === 'markdown' ? formatBoardUpsertMarkdown(report) : undefined;
  if (!report.ok) {
    return createGovFailure('Board Upsert Failed', `board-upsert encountered ${report.errors.length} error(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess(
    `Board upsert (${report.dryRun ? 'dry-run' : 'apply'}): scanned ${report.scannedIssues} issue(s) across ${report.discoveredRepos} repo(s), upserted ${report.upserted}`,
    report,
    HTTP_STATUS.OK,
    rawText,
  );
};
