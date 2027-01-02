import { DEFAULT_RETRY_DELAY_MS } from '@build-once-spa/contracts/governance';
import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { resolveDirectGraphqlUrl } from '../board/projectBoardDirectGraphql.ts';
import { HTTP_DEFAULTS, USER_AGENT } from '../httpDefaults.ts';
import type { BoardGraphQlContext, DiscoverRepositoriesOptions } from './types.ts';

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
    Accept: CONTENT_TYPE.GITHUB_JSON, 'Content-Type': CONTENT_TYPE.JSON,
    'User-Agent': USER_AGENT, ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  for (let attempt = 0; attempt <= ctx.maxRetries; attempt += 1) {
    const res = await ctx.fetchImpl(ctx.url, {
      method: HTTP_METHOD.POST,
      headers,
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(ctx.timeoutMs),
    });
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
