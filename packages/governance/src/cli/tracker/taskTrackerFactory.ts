import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import {
  createGitHubAppTokenProvider,
  createGitHubTaskTrackerAdapter,
  createJiraTaskTrackerAdapter,
} from '#tracker/index.ts';
import type { TaskTrackerAdapter, TaskTrackerProvider } from '#tracker/index.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { CLI_ERROR_TYPE, createGovFailure } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Result of resolving a CLI-configured `TaskTrackerAdapter`. */
export interface BuiltTaskTracker {
  readonly adapter?: TaskTrackerAdapter;
  readonly error?: GovernanceCliResponse;
}

/** Resolves a GitHub or Jira `TaskTrackerAdapter` from CLI flags and environment variables. */
export const createTaskTrackerFromCli = (
  event: GovernanceCliEvent,
  cfg: ResolvedGovernanceConfig['ticketSync'],
  provider: TaskTrackerProvider,
): BuiltTaskTracker => {
  if (provider === 'jira') {
    const baseUrl =
      getOptionalFlag(event.flags, 'jira-url') ??
      event.services.resolveEnv('JIRA_LIVE_URL') ??
      event.services.resolveEnv('JIRA_BASE_URL');
    if (!baseUrl) {
      return {
        error: createGovFailure(
          CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG,
          'Jira tracker requires --jira-url <url> or JIRA_BASE_URL / JIRA_LIVE_URL.',
          HTTP_STATUS.BAD_REQUEST,
        ),
      };
    }

    const email = getOptionalFlag(event.flags, 'jira-email') ?? event.services.resolveEnv('JIRA_EMAIL');
    const apiToken = event.services.resolveEnv('JIRA_API_TOKEN');
    const bearerToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN) ?? event.services.resolveEnv('JIRA_BEARER_TOKEN');

    return {
      adapter: createJiraTaskTrackerAdapter({
        baseUrl,
        ...(email === undefined ? {} : { email }),
        ...(apiToken === undefined ? {} : { apiToken }),
        ...(bearerToken === undefined ? {} : { bearerToken }),
        timeoutMs: cfg.timeoutMs,
      }),
    };
  }

  const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? event.services.resolveEnv('GITHUB_LIVE_URL') ?? cfg.apiBaseUrl;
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
  const token = getToken ? undefined : (explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN'));

  return {
    adapter: createGitHubTaskTrackerAdapter({
      ...(token === undefined ? {} : { token }),
      ...(getToken === undefined ? {} : { getToken }),
      apiBaseUrl,
      graphqlUrl: cfg.graphqlUrl,
      timeoutMs: cfg.timeoutMs,
    }),
  };
};
