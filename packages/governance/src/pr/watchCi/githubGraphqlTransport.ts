import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '#tracker/httpDefaults.ts';
import { WATCH_CI_DEFAULTS } from '#config/defaults/watchCiCliDefaults.ts';
import { fetchFailedJobLogTail } from './githubJobLogTransport.ts';
import { buildBatchedWatchQuery, parseBatchedWatchResponse } from './githubGraphqlParser.ts';
import type { WatchCiTransport } from './types.ts';

export { buildBatchedWatchQuery, parseBatchedWatchResponse };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Creates a GitHub GraphQL + REST Actions log transport for `watch-ci`. */
export const createGithubWatchCiTransport = (options: {
  readonly apiBase?: string;
  readonly token?: string;
  readonly fetchImpl: typeof fetch;
}): WatchCiTransport => {
  const apiBase = (options.apiBase ?? WATCH_CI_DEFAULTS.API_BASE_URL).replace(/\/+$/, '');
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'Content-Type': CONTENT_TYPE.JSON,
    'User-Agent': USER_AGENT,
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
  };

  return {
    fetchOpenPrs: async (targets) => {
      if (targets.length === 0) return [];
      const res = await options.fetchImpl(`${apiBase}/graphql`, {
        method: HTTP_METHOD.POST,
        headers,
        body: JSON.stringify({ query: buildBatchedWatchQuery(targets) }),
        signal: AbortSignal.timeout(15_000),
      });
      const text = await res.text();
      const json: unknown = text ? JSON.parse(text) : {};

      if (res.status >= 400) throw new Error(`GitHub GraphQL query failed (HTTP ${res.status}).`);
      if (isRecord(json) && Array.isArray(json['errors']) && json['errors'].length > 0 && !isRecord(json['data'])) {
        throw new Error('GitHub GraphQL query returned errors.');
      }

      return parseBatchedWatchResponse(json, targets);
    },
    fetchFailedJobLog: (owner, repo, jobId, tailLines) =>
      fetchFailedJobLogTail({
        apiBase,
        owner,
        repo,
        jobId,
        tailLines,
        fetchImpl: options.fetchImpl,
        ...(options.token ? { token: options.token } : {}),
      }),
  };
};
