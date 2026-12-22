import type { ResolvedGovernanceConfig } from '../config/types.ts';
import {
  createGitHubAppTokenProvider, createGitHubTaskTrackerAdapter, createJiraTaskTrackerAdapter,
} from '../tracker/index.ts';
import type { TaskTrackerAdapter, TaskTrackerProvider } from '../tracker/index.ts';
import { getOptionalFlag } from './flagUtils.ts';
import { createGovFailure } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** Resolves a GitHub or Jira `TaskTrackerAdapter` from CLI flags and environment variables. */
export function createTaskTrackerFromCli(
  event: GovernanceCliEvent,
  cfg: ResolvedGovernanceConfig['ticketSync'],
  provider: TaskTrackerProvider,
): { readonly adapter?: TaskTrackerAdapter; readonly error?: GovernanceCliResponse } {
  if (provider === 'jira') {
    const baseUrl = getOptionalFlag(event.flags, 'jira-url') ?? event.services.resolveEnv('JIRA_LIVE_URL') ?? event.services.resolveEnv('JIRA_BASE_URL');
    if (!baseUrl) {
      return { error: createGovFailure('Missing Required Flag', 'Jira tracker requires --jira-url <url> or JIRA_BASE_URL / JIRA_LIVE_URL.', 400) };
    }

    const email = getOptionalFlag(event.flags, 'jira-email') ?? event.services.resolveEnv('JIRA_EMAIL');
    const apiToken = event.services.resolveEnv('JIRA_API_TOKEN');
    const bearerToken = getOptionalFlag(event.flags, 'token') ?? event.services.resolveEnv('JIRA_BEARER_TOKEN');

    return { adapter: createJiraTaskTrackerAdapter({ baseUrl, email, apiToken, bearerToken, timeoutMs: cfg.timeoutMs }) };
  }

  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? event.services.resolveEnv('GITHUB_LIVE_URL') ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, 'token');
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appPrivateKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');
  const getToken = !explicitToken && appId && appPrivateKey
    ? createGitHubAppTokenProvider({ appId, privateKeyPem: appPrivateKey, apiBaseUrl, timeoutMs: cfg.timeoutMs })
    : undefined;
  const token = getToken ? undefined : (explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN'));

  return { adapter: createGitHubTaskTrackerAdapter({ token, getToken, apiBaseUrl, graphqlUrl: cfg.graphqlUrl, timeoutMs: cfg.timeoutMs }) };
}
