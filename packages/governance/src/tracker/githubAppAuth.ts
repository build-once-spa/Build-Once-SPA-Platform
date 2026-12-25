import crypto from 'node:crypto';
import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { TrackerFetchLike } from './types.ts';

/** Function resolving a Bearer token for a target `owner/repo` slug. */
export type GitHubTokenProvider = (repoSlug: string) => Promise<string>;

/** Configuration for minting short-lived per-owner GitHub App installation tokens. */
export interface GitHubAppAuthOptions {
  readonly appId: string;
  readonly privateKeyPem: string;
  readonly apiBaseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly nowMs?: () => number;
}

interface CachedInstallationToken {
  readonly token: string;
  readonly expiresAtMs: number;
}

const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/** Normalizes literal `\n` escape sequences into real PEM newlines when loaded from env vars. */
export function normalizePrivateKeyPem(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('\\n') && !trimmed.includes('\n')) {
    return trimmed.replace(/\\n/g, '\n').trim();
  }

  return trimmed;
}

/** Signs a short-lived RS256 GitHub App JWT (`<= 9 min`) using Node's built-in `node:crypto`. */
export function createGitHubAppJwt(
  appId: string,
  privateKeyPem: string,
  nowSec = Math.floor(Date.now() / 1000),
): string {
  const trimmedId = appId.trim();
  const pem = normalizePrivateKeyPem(privateKeyPem);
  if (!trimmedId) throw new Error('GitHub App ID (or Client ID) is required.');
  if (!pem.includes('PRIVATE KEY')) throw new Error('GitHub App private key must be a valid PEM block.');

  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      iat: nowSec - 60,
      exp: nowSec + 540,
      iss: trimmedId,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const signature = crypto.createSign('RSA-SHA256').update(signingInput).end().sign(pem);

  return `${signingInput}.${toBase64Url(signature)}`;
}

/** Resolves a GitHub token for a target `owner/repo` slug, or a bare `owner` login for owner-scoped installations. */
async function requestOwnerInstallationToken(
  requestAppJson: <T>(method: string, endpointPath: string, jwt: string) => Promise<T>,
  owner: string,
  repo: string | undefined,
  jwt: string,
): Promise<number> {
  if (repo) {
    const install = await requestAppJson<{ readonly id: number }>('GET', `/repos/${owner}/${repo}/installation`, jwt);
    return install.id;
  }

  for (const path of [`/users/${owner}/installation`, `/orgs/${owner}/installation`]) {
    try {
      const install = await requestAppJson<{ readonly id: number }>('GET', path, jwt);
      return install.id;
    } catch (err) {
      void err;
    }
  }

  throw new Error(`GitHub App auth could not resolve an installation for owner "${owner}".`);
}

/**
 * Creates a dynamic per-owner GitHub App installation token provider.
 * Looks up `GET /repos/{owner}/{repo}/installation` (or user/org installation when passed a bare owner)
 * and exchanges the App JWT for a cached 1-hour installation access token scoped to that owner.
 */
export function createGitHubAppTokenProvider(options: GitHubAppAuthOptions): GitHubTokenProvider {
  const baseUrl = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const nowMs = options.nowMs ?? (() => Date.now());
  const cache = new Map<string, CachedInstallationToken>();

  async function requestAppJson<T>(method: string, endpointPath: string, jwt: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
        method,
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${jwt}`,
          'x-github-api-version': '2022-11-28',
        },
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`GitHub App auth ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);
      }

      return JSON.parse(text) as T;
    } finally {
      clearTimeout(timer);
    }
  }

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
    const installationId = await requestOwnerInstallationToken(requestAppJson, owner, repo, jwt);
    const minted = await requestAppJson<{ readonly token: string; readonly expires_at?: string }>(
      'POST',
      `/app/installations/${installationId}/access_tokens`,
      jwt,
    );

    const parsedExp = minted.expires_at ? Date.parse(minted.expires_at) : Number.NaN;
    const expiresAtMs = Number.isFinite(parsedExp) ? parsedExp : currentMs + 55 * 60 * 1000;
    cache.set(owner, { token: minted.token, expiresAtMs });

    return minted.token;
  };
}
