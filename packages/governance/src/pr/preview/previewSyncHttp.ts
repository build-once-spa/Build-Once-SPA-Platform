import { CONTENT_TYPE, type HttpMethod } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '#tracker/httpDefaults.ts';
import type { TrackerFetchLike } from '#tracker/types/tracker.ts';

/** Provider-agnostic target identifying a GitHub PR or GitLab MR to sync preview metadata onto. */
export type SyncPreviewTarget =
  | { readonly provider: 'github-pr'; readonly owner: string; readonly repo: string; readonly number: number }
  | { readonly provider: 'gitlab-mr'; readonly projectPath: string; readonly iid: number };

/** Options accepted by `syncChangesetPreview`. */
export interface SyncChangesetPreviewOptions {
  readonly target: SyncPreviewTarget;
  readonly previewUrl: string;
  readonly manifestUrl: string;
  readonly commitSha: string;
  readonly subpaths?: readonly string[];
  readonly retentionDays?: number;
  readonly retentionMechanism?: string;
  readonly verified?: boolean;
  readonly commentMarker?: string;
  readonly updateBody?: boolean;
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: (owner: string) => Promise<string>;
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: TrackerFetchLike;
  readonly timeoutMs?: number;
}

/** Structured outcome returned by `syncChangesetPreview`. */
export interface SyncChangesetPreviewResult {
  readonly commentAction: 'created' | 'updated' | 'dry-run';
  readonly bodyUpdated: boolean;
  readonly commentBody: string;
  readonly warning?: string;
}

/** Normalized HTTP response envelope used by preview sync providers. */
interface PreviewHttpResult {
  readonly status: number;
  readonly ok: boolean;
  readonly text: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Finds an existing comment/note ID containing the given sticky marker. */
export const findMarkedCommentId = (rawJson: string, marker: string): number | undefined => {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) return undefined;

  for (const item of parsed) {
    if (!isRecord(item)) continue;
    const id = item['id'];
    const body = item['body'];
    if (typeof id === 'number' && typeof body === 'string' && body.includes(marker)) {
      return id;
    }
  }
  return undefined;
};

/** Reads a top-level string field from a JSON object payload, returning `''` when absent. */
export const readStringField = (rawJson: string, field: string): string => {
  const parsed: unknown = JSON.parse(rawJson);
  if (!isRecord(parsed)) return '';
  const val = parsed[field];
  return typeof val === 'string' ? val : '';
};

/** Sends a timed HTTP JSON request via injected or global `fetch`. */
export const sendPreviewRequest = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  method: HttpMethod,
  headers: Record<string, string>,
  timeoutMs: number,
  body?: unknown,
): Promise<PreviewHttpResult> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      method,
      headers: body === undefined ? headers : { ...headers, 'Content-Type': CONTENT_TYPE.JSON },
      signal: controller.signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, ok: res.ok, text: await res.text() };
  } finally {
    clearTimeout(timer);
  }
};

/** Builds GitHub REST headers for preview sync requests. */
export const buildGithubPreviewHeaders = (token?: string): Record<string, string> => {
  return {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};
