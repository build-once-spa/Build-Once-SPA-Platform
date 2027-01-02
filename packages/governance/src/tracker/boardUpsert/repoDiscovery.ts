import { DEFAULT_RETRY_DELAY_MS } from '@build-once-spa/contracts/governance';
import { resolveDirectGraphqlUrl } from '../board/projectBoardDirectGraphql.ts';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import type { BoardGraphQlContext, DiscoverRepositoriesOptions, RepoDiscoveryReport } from './types.ts';

/** Default GitHub owners scanned when `--owners` and `--repos` are both omitted. */
export const DEFAULT_BOARD_UPSERT_OWNERS: readonly string[] = ['bbcawodu', 'build-once-spa', 'openwebclient'];

const OWNER_REPOS_QUERY =
  'query($owner:String!,$cursor:String){repositoryOwner(login:$owner){repositories(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{nameWithOwner isArchived}}}}';

const REPO_SLUG_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Builds a `BoardGraphQlContext` from user options with deterministic defaults. */
export const createBoardGraphQlContext = (options: DiscoverRepositoriesOptions): BoardGraphQlContext => {
  return {
    fetchImpl: options.fetchImpl ?? ((u, init) => fetch(u, init)),
    url: resolveDirectGraphqlUrl(options),
    timeoutMs: options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs,
    maxRetries: options.maxRetries ?? 3,
    baseDelayMs: options.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS,
    sleep: options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
  };
};

/** Formats an actionable diagnostic when a GitHub token lacks required ProjectV2 or org/repo scopes. */
export const formatScopeDiagnostic = (status: number, detail: string, contextLabel: string): string => {
  return `Insufficient GitHub token scopes for ${contextLabel} (HTTP ${status}): verify token has "project", "read:org", and "repo" scopes (or GitHub App Read/Write Projects + Issues + Metadata). Detail: ${detail}`;
};

const readResponseHeader = (res: unknown, name: string): string | null => {
  if (typeof res !== 'object' || res === null) return null;
  const headers: unknown = Reflect.get(res, 'headers');
  if (typeof headers !== 'object' || headers === null) return null;

  const getter: unknown = Reflect.get(headers, 'get');
  if (typeof getter !== 'function') return null;
  const val: unknown = Reflect.apply(getter, headers, [name]);
  return typeof val === 'string' ? val : null;
};

const isRateLimitedResponse = (status: number, res: unknown, errors: readonly Record<string, unknown>[]): boolean => {
  if (status === 429 || status >= 500) return true;
  if (status === 403 && (readResponseHeader(res, 'x-ratelimit-remaining') === '0' || readResponseHeader(res, 'retry-after') !== null)) return true;
  return errors.some((e) => e['type'] === 'RATE_LIMITED' || String(e['message'] ?? '').toLowerCase().includes('rate limit'));
};

const isScopeError = (status: number, errors: readonly Record<string, unknown>[]): string | undefined => {
  for (const err of errors) {
    const type = typeof err['type'] === 'string' ? err['type'] : '';
    const msg = typeof err['message'] === 'string' ? err['message'] : '';
    if (type === 'FORBIDDEN' || type === 'INSUFFICIENT_SCOPES' || /scope|permission|not accessible|authorized/i.test(msg)) return msg || type;
  }
  return status === 401 || status === 403 ? `HTTP ${status}` : undefined;
};

/** Executes a GraphQL call with exponential backoff retry on rate-limit or transient 5xx responses. */
export const runBoardGraphQl = async (
  ctx: BoardGraphQlContext,
  token: string | undefined,
  query: string,
  variables: Record<string, unknown>,
  contextLabel: string,
): Promise<{ readonly ok: boolean; readonly data?: Record<string, unknown>; readonly error?: string }> => {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json', 'Content-Type': 'application/json',
    'User-Agent': 'build-once-spa-governance', ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  for (let attempt = 0; attempt <= ctx.maxRetries; attempt += 1) {
    const res = await ctx.fetchImpl(ctx.url, { method: 'POST', headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(ctx.timeoutMs) });
    const rawText = await res.text();
    const parsed: unknown = rawText ? JSON.parse(rawText) : {};
    const body = isRecord(parsed) ? parsed : {};
    const errors = Array.isArray(body['errors']) ? body['errors'].filter(isRecord) : [];

    if (isRateLimitedResponse(res.status, res, errors) && attempt < ctx.maxRetries) {
      const retryHeader = Number(readResponseHeader(res, 'retry-after'));
      await ctx.sleep(Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader * 1000 : ctx.baseDelayMs * 2 ** attempt);
      continue;
    }

    const scopeMsg = isScopeError(res.status, errors);
    if (scopeMsg) return { ok: false, error: formatScopeDiagnostic(res.status, scopeMsg, contextLabel) };
    if (errors.length > 0 || res.status >= 400) {
      const msg = errors.map((e) => (typeof e['message'] === 'string' ? e['message'] : 'GraphQL error')).join('; ');
      return { ok: false, error: `${contextLabel}: ${msg || `HTTP ${res.status}`}` };
    }
    return { ok: true, ...(isRecord(body['data']) ? { data: body['data'] } : {}) };
  }
  return { ok: false, error: `${contextLabel}: exceeded retry budget (${ctx.maxRetries})` };
};

const resolveOwnerToken = async (options: DiscoverRepositoriesOptions, target: string): Promise<string | undefined> => {
  if (options.token) return options.token;
  if (options.getToken) {
    try { return await options.getToken(target); }
    catch { return options.fallbackToken; }
  }
  return options.fallbackToken;
};

/** Discovers active repositories across `--owners` and explicit `--repos`, excluding archived/excluded slugs. */
export const discoverRepositories = async (options: DiscoverRepositoriesOptions = {}): Promise<RepoDiscoveryReport> => {
  const ctx = createBoardGraphQlContext(options);
  const excludeSet = new Set((options.excludeRepos ?? []).map((r) => r.trim().toLowerCase()).filter(Boolean));
  const includeArchived = Boolean(options.includeArchived);
  const explicitRepos = (options.repos ?? []).map((r) => r.trim()).filter(Boolean);
  const owners = options.owners ? [...new Set(options.owners.map((o) => o.trim()).filter(Boolean))]
    : explicitRepos.length > 0 ? [] : [...DEFAULT_BOARD_UPSERT_OWNERS];

  const seen = new Map<string, string>();
  const errors: string[] = [];
  let excludedCount = 0; let archivedSkippedCount = 0;

  for (const slug of explicitRepos) {
    if (!REPO_SLUG_RE.test(slug)) { errors.push(`Invalid repository slug "${slug}" (expected owner/repo).`); continue; }
    if (excludeSet.has(slug.toLowerCase())) { excludedCount += 1; continue; }
    seen.set(slug.toLowerCase(), slug);
  }

  for (const owner of owners) {
    const token = await resolveOwnerToken(options, owner);
    let cursor: string | null = null;
    for (let page = 0; page < 50; page += 1) {
      const res = await runBoardGraphQl(ctx, token, OWNER_REPOS_QUERY, { owner, cursor }, `owner "${owner}" discovery`);
      if (!res.ok) { errors.push(res.error ?? `Failed discovering repositories for "${owner}"`); break; }
      const ownerNode = isRecord(res.data?.['repositoryOwner']) ? res.data['repositoryOwner'] : undefined;
      const repoConn = ownerNode && isRecord(ownerNode['repositories']) ? ownerNode['repositories'] : undefined;
      if (!repoConn) { errors.push(`GitHub owner "${owner}" not found or inaccessible.`); break; }

      for (const node of Array.isArray(repoConn['nodes']) ? repoConn['nodes'].filter(isRecord) : []) {
        const slug = typeof node['nameWithOwner'] === 'string' ? node['nameWithOwner'] : '';
        if (!slug) continue;
        if (!includeArchived && node['isArchived'] === true) { archivedSkippedCount += 1; continue; }
        if (excludeSet.has(slug.toLowerCase())) { excludedCount += 1; continue; }
        seen.set(slug.toLowerCase(), slug);
      }
      const pageInfo = isRecord(repoConn['pageInfo']) ? repoConn['pageInfo'] : undefined;
      if (pageInfo?.['hasNextPage'] === true && typeof pageInfo['endCursor'] === 'string') cursor = pageInfo['endCursor'];
      else break;
    }
  }
  return { ok: errors.length === 0, repos: [...seen.values()], excludedCount, archivedSkippedCount, errors };
};
