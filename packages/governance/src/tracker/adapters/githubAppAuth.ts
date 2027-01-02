import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { GitHubAppAuthOptions, GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';
import { createGitHubAppJwt, normalizePrivateKeyPem, requestAppJson } from './githubAppJwt.ts';

export { createGitHubAppJwt, normalizePrivateKeyPem };
export type { GitHubAppAuthOptions, GitHubTokenProvider };

interface CachedInstallationToken {
  readonly token: string;
  readonly expiresAtMs: number;
}

const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

const readNumericField = (raw: unknown, field: string): number | undefined => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const val: unknown = Reflect.get(raw, field);
  return typeof val === 'number' ? val : undefined;
};

const readStringField = (raw: unknown, field: string): string | undefined => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const val: unknown = Reflect.get(raw, field);
  return typeof val === 'string' ? val : undefined;
};

const requestOwnerInstallationId = async (
  fetchJson: (method: string, endpointPath: string, jwt: string) => Promise<unknown>,
  owner: string,
  repo: string | undefined,
  jwt: string,
): Promise<number> => {
  if (repo) {
    const install = await fetchJson(HTTP_METHOD.GET, `/repos/${owner}/${repo}/installation`, jwt);
    const id = readNumericField(install, 'id');
    if (id !== undefined) return id;
  }

  for (const endpointPath of [`/users/${owner}/installation`, `/orgs/${owner}/installation`]) {
    try {
      const install = await fetchJson(HTTP_METHOD.GET, endpointPath, jwt);
      const id = readNumericField(install, 'id');
      if (id !== undefined) return id;
    } catch (err) {
      void err;
    }
  }

  throw new Error(`GitHub App auth could not resolve an installation for owner "${owner}".`);
};

/**
 * Creates a dynamic per-owner GitHub App installation token provider.
 * Looks up `GET /repos/{owner}/{repo}/installation` (or user/org installation when passed a bare owner)
 * and exchanges the App JWT for a cached 1-hour installation access token scoped to that owner.
 */
export const createGitHubAppTokenProvider = (options: GitHubAppAuthOptions): GitHubTokenProvider => {
  const baseUrl = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const nowMs = options.nowMs ?? (() => Date.now());
  const cache = new Map<string, CachedInstallationToken>();

  const fetchJson = (method: string, endpointPath: string, jwt: string): Promise<unknown> =>
    requestAppJson(fetchImpl, baseUrl, timeoutMs, method, endpointPath, jwt);

  return async (repoSlug: string): Promise<string> => {
    const [owner, repo] = repoSlug.trim().split('/');
    if (!owner || (repoSlug.includes('/') && !repo)) {
      throw new Error(`Invalid repository slug "${repoSlug}" for GitHub App auth.`);
    }

    const currentMs = nowMs();
    const cached = cache.get(owner);
    if (cached && cached.expiresAtMs - TOKEN_REFRESH_SKEW_MS > currentMs) {
      return cached.token;
    }

    const jwt = createGitHubAppJwt(options.appId, options.privateKeyPem, Math.floor(currentMs / 1000));
    const installationId = await requestOwnerInstallationId(fetchJson, owner, repo, jwt);
    const minted = await fetchJson(HTTP_METHOD.POST, `/app/installations/${installationId}/access_tokens`, jwt);
    const token = readStringField(minted, 'token');
    if (!token) throw new Error('GitHub App installation token response missing token string.');

    const expiresAtStr = readStringField(minted, 'expires_at');
    const parsedExp = expiresAtStr ? Date.parse(expiresAtStr) : Number.NaN;
    const expiresAtMs = Number.isFinite(parsedExp) ? parsedExp : currentMs + 55 * 60 * 1000;
    cache.set(owner, { token, expiresAtMs });

    return token;
  };
};
