import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { createGitHubAppTokenProvider, resolveBoardSyncPolicy } from '#tracker/index.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import type { GovernanceCliEvent } from '../core/types.ts';

/** Parses and validates a comma-separated list of positive issue numbers. */
export const parseIssueNumbers = (rawList: readonly string[] | undefined): number[] | null => {
  if (!rawList || rawList.length === 0) return [];

  const parsed: number[] = [];
  for (const item of rawList) {
    if (!/^\d+$/.test(item)) return null;
    const num = Number(item);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    parsed.push(num);
  }

  return parsed;
};

/** Resolves GitHub API tokens, board IDs, and board policy for issue-based `ticket-delivery`. */
export const resolveDeliveryGithubContext = (
  event: GovernanceCliEvent,
  loadedConfig: ResolvedGovernanceConfig,
) => {
  const cfg = loadedConfig.ticketSync;
  const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
  const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv(GOV_ENV_VAR.APP_ID);
  const appPrivateKey = event.services.resolveEnv(GOV_ENV_VAR.APP_PRIVATE_KEY);

  const getToken = !explicitToken && appId && appPrivateKey
    ? createGitHubAppTokenProvider({
      appId,
      privateKeyPem: appPrivateKey,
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

  const extraProjectIds = [
    ...(event.services.resolveEnv('GOV_PROJECT_IDS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    ...(cfg.projectBoard?.projectId ? [cfg.projectBoard.projectId] : []),
    ...(cfg.projectBoard?.projectIds ?? []),
  ];

  return {
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
    token,
    fallbackToken,
    getToken,
    extraProjectIds,
    boardPolicy: resolveBoardSyncPolicy(cfg.projectBoard),
  };
};
