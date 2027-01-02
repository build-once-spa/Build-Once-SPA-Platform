import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import {
  createGitHubAppTokenProvider,
  parseWorkItemRef,
  reconcileProjectV2BoardsById,
  reconcileRepositoryTicketsAndBoards,
  syncParentWorkItem,
  type IssueTrackerAdapter,
} from '#tracker/index.ts';
import {
  getCsvFlag,
  getOptionalFlag,
  getOptionalNumberFlag,
  parseRepoSlug,
} from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import { createTaskTrackerFromCli } from './taskTrackerFactory.ts';

const resolveProjectIds = (event: GovernanceCliEvent, cfg: ResolvedGovernanceConfig['ticketSync']): readonly string[] => {
  const fromFlag = getCsvFlag(event.flags, 'project-ids') ?? [];
  const envRaw = event.services.resolveEnv('GOV_PROJECT_IDS') ?? '';
  const fromEnv = envRaw.split(',').map((s) => s.trim()).filter(Boolean);
  const fromCfg = [
    ...(cfg.projectBoard?.projectId ? [cfg.projectBoard.projectId] : []),
    ...(cfg.projectBoard?.projectIds ?? []),
  ];
  return [...new Set([...fromFlag, ...fromEnv, ...fromCfg])];
};

const resolveSyncAuth = (event: GovernanceCliEvent, cfg: ResolvedGovernanceConfig['ticketSync']) => {
  const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
  const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv(GOV_ENV_VAR.APP_ID);
  const appKey = event.services.resolveEnv(GOV_ENV_VAR.APP_PRIVATE_KEY);

  const getToken = !explicitToken && appId && appKey
    ? createGitHubAppTokenProvider({
      appId,
      privateKeyPem: appPrivateKeyOrThrow(appKey),
      apiBaseUrl,
      timeoutMs: cfg.timeoutMs,
    })
    : undefined;

  const fallbackToken =
    explicitToken ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GH_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');
  const token = getToken ? undefined : fallbackToken;
  const extraProjectIds = resolveProjectIds(event, cfg);

  return {
    ...(token === undefined ? {} : { token }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    ...(getToken === undefined ? {} : { getToken }),
    extraProjectIds,
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  };
};

const appPrivateKeyOrThrow = (key: string): string => {
  return key;
};

const buildAdapter = (event: GovernanceCliEvent, cfg: ResolvedGovernanceConfig['ticketSync']): IssueTrackerAdapter => {
  if (event.services.trackerAdapter) return event.services.trackerAdapter;
  const auth = resolveSyncAuth(event, cfg);
  return event.services.createGitHubTrackerAdapter({
    ...(auth.token === undefined ? {} : { token: auth.token }),
    ...(auth.getToken === undefined ? {} : { getToken: auth.getToken }),
    apiBaseUrl: auth.apiBaseUrl,
    graphqlUrl: auth.graphqlUrl,
    timeoutMs: auth.timeoutMs,
  });
};

/** Handles `build-once-gov sync-parent-issue` across single issues, Epics, multi-repo reconciles, and ProjectV2 IDs. */
export const handleSyncParentIssue = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'sync-parent-issue');
  if (blocked) return blocked;

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const workItemFlag = getOptionalFlag(event.flags, 'work-item');
  const reposCsv = getCsvFlag(event.flags, 'repos');
  const projectIdsCsv = getCsvFlag(event.flags, 'project-ids');
  const repoSlug = getOptionalFlag(event.flags, 'repo');

  if ((reposCsv && reposCsv.length > 0) || (projectIdsCsv && projectIdsCsv.length > 0)) {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
    const auth = resolveSyncAuth(event, loaded.config.ticketSync);
    const dryRun = Boolean(event.flags['dry-run']);

    const repoReport = reposCsv && reposCsv.length > 0
      ? await reconcileRepositoryTicketsAndBoards({
        repos: reposCsv, reconcileBoards: Boolean(event.flags['reconcile-boards']), dryRun,
        policy: loaded.config.ticketSync, ...auth,
      })
      : undefined;

    const targetProjects = projectIdsCsv && projectIdsCsv.length > 0 ? projectIdsCsv : auth.extraProjectIds;
    const directBoards = targetProjects.length > 0
      ? await reconcileProjectV2BoardsById({ projectIds: targetProjects, ...auth, dryRun })
      : undefined;

    return createGovSuccess(
      `Reconciled ${repoReport?.epicsSynced.length ?? 0} Epic(s), ${repoReport?.leafItemsReconciled ?? 0} leaf item(s), and ${directBoards?.itemsUpdated ?? 0} direct ProjectV2 card(s)`,
      { ...(repoReport ? { repoReport } : {}), ...(directBoards ? { directBoards } : {}) },
    );
  }

  if (workItemFlag) {
    const parsedRepo = repoSlug ? parseRepoSlug(repoSlug) : null;
    const ref = parseWorkItemRef(workItemFlag, parsedRepo ?? undefined);
    if (!ref) return createGovFailure('Invalid Work Item', `Cannot parse work item "${workItemFlag}".`, HTTP_STATUS.BAD_REQUEST);

    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
    const built = createTaskTrackerFromCli(event, loaded.config.ticketSync, ref.provider);
    if (built.error || !built.adapter) {
      return built.error ?? createGovFailure('Tracker Error', 'Failed to initialize task tracker adapter.', HTTP_STATUS.BAD_REQUEST);
    }

    const result = await syncParentWorkItem(built.adapter, ref, loaded.config.ticketSync, Boolean(event.flags['dry-run']));
    return createGovSuccess(result.summary, result);
  }

  const issueNum = getOptionalNumberFlag(event.flags, 'issue');
  if (!repoSlug || issueNum === undefined) {
    return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'sync-parent-issue requires --repo <owner/repo> --issue <num>, --repos <o/r,...>, --project-ids <PVT_...>, or --work-item <PROJ-123>.', HTTP_STATUS.BAD_REQUEST);
  }

  const parsed = parseRepoSlug(repoSlug);
  if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoSlug}".`, HTTP_STATUS.BAD_REQUEST);

  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const adapter = buildAdapter(event, loaded.config.ticketSync);
  const mutationAuth = event.services.trackerAdapter ? undefined : resolveSyncAuth(event, loaded.config.ticketSync);

  const result = await event.services.syncParentIssue(
    adapter, { owner: parsed.owner, repo: parsed.repo, number: issueNum },
    loaded.config.ticketSync, Boolean(event.flags['dry-run']), mutationAuth,
  );
  return createGovSuccess(result.summary, result);
};
