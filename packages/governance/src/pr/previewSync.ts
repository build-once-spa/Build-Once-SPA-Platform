import type { TrackerFetchLike } from '../tracker/types.ts';
import { CHANGESET_COMMENT_MARKER, renderChangesetPreviewComment } from './prContract.ts';
import { injectPreviewUrlIntoBody } from './previewTestingCheck.ts';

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

interface HttpResult {
  readonly status: number;
  readonly ok: boolean;
  readonly text: string;
}

async function sendRequest(
  fetchImpl: TrackerFetchLike,
  url: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT',
  headers: Record<string, string>,
  timeoutMs: number,
  body?: unknown,
): Promise<HttpResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      method,
      headers: body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, ok: res.ok, text: await res.text() };
  } finally {
    clearTimeout(timer);
  }
}

function buildGithubHeaders(token?: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function syncGitHubPreview(
  opts: SyncChangesetPreviewOptions,
  target: Extract<SyncPreviewTarget, { readonly provider: 'github-pr' }>,
  commentBody: string,
  marker: string,
): Promise<SyncChangesetPreviewResult> {
  const fetchImpl: TrackerFetchLike = opts.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const baseUrl = (opts.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const primaryToken = opts.getToken ? await opts.getToken(target.owner) : opts.token;
  const headers = buildGithubHeaders(primaryToken);

  const issueCommentsUrl = `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/${target.number}/comments?per_page=100`;
  const listRes = await sendRequest(fetchImpl, issueCommentsUrl, 'GET', headers, timeoutMs);
  if (!listRes.ok) throw new Error(`GitHub list comments failed (${listRes.status}): ${listRes.text.slice(0, 200)}`);

  const comments = JSON.parse(listRes.text) as readonly { readonly id: number; readonly body?: string }[];
  const existing = comments.find((c) => typeof c.body === 'string' && c.body.includes(marker));
  const commentAction: 'created' | 'updated' = existing ? 'updated' : 'created';
  const commentUrl = existing
    ? `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/comments/${existing.id}`
    : `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/${target.number}/comments`;
  const upsertRes = await sendRequest(fetchImpl, commentUrl, existing ? 'PATCH' : 'POST', headers, timeoutMs, { body: commentBody });
  if (!upsertRes.ok) throw new Error(`GitHub upsert preview comment failed (${upsertRes.status}): ${upsertRes.text.slice(0, 200)}`);

  if (opts.updateBody === false) return { commentAction, bodyUpdated: false, commentBody };

  const prUrl = `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/pulls/${target.number}`;
  const prRes = await sendRequest(fetchImpl, prUrl, 'GET', headers, timeoutMs);
  if (!prRes.ok) {
    return { commentAction, bodyUpdated: false, commentBody, warning: `Skipped PR body sync (GET ${prRes.status}).` };
  }

  const pr = JSON.parse(prRes.text) as { readonly body?: string | null };
  const injected = injectPreviewUrlIntoBody(pr.body ?? '', opts.previewUrl, opts.manifestUrl);
  if (!injected.updated) return { commentAction, bodyUpdated: false, commentBody };

  let patchRes = await sendRequest(fetchImpl, prUrl, 'PATCH', headers, timeoutMs, { body: injected.body });
  if (!patchRes.ok && (patchRes.status === 401 || patchRes.status === 403) && opts.fallbackToken && opts.fallbackToken !== primaryToken) {
    patchRes = await sendRequest(fetchImpl, prUrl, 'PATCH', buildGithubHeaders(opts.fallbackToken), timeoutMs, { body: injected.body });
  }

  if (!patchRes.ok) {
    return { commentAction, bodyUpdated: false, commentBody, warning: `PR body preview-URL backfill skipped (PATCH ${patchRes.status}).` };
  }

  return { commentAction, bodyUpdated: true, commentBody };
}

async function syncGitLabPreview(
  opts: SyncChangesetPreviewOptions,
  target: Extract<SyncPreviewTarget, { readonly provider: 'gitlab-mr' }>,
  commentBody: string,
  marker: string,
): Promise<SyncChangesetPreviewResult> {
  const fetchImpl: TrackerFetchLike = opts.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const baseUrl = (opts.apiBaseUrl ?? 'https://gitlab.com/api/v4').replace(/\/+$/, '');
  const encoded = encodeURIComponent(target.projectPath);
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.token ? { 'PRIVATE-TOKEN': opts.token } : {}) };

  const notesUrl = `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes?per_page=100`;
  const listRes = await sendRequest(fetchImpl, notesUrl, 'GET', headers, timeoutMs);
  if (!listRes.ok) throw new Error(`GitLab list notes failed (${listRes.status}): ${listRes.text.slice(0, 200)}`);

  const notes = JSON.parse(listRes.text) as readonly { readonly id: number; readonly body?: string }[];
  const existing = notes.find((n) => typeof n.body === 'string' && n.body.includes(marker));
  const commentAction: 'created' | 'updated' = existing ? 'updated' : 'created';
  const noteUrl = existing
    ? `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes/${existing.id}`
    : `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes`;
  const upsertRes = await sendRequest(fetchImpl, noteUrl, existing ? 'PUT' : 'POST', headers, timeoutMs, { body: commentBody });
  if (!upsertRes.ok) throw new Error(`GitLab upsert preview note failed (${upsertRes.status}): ${upsertRes.text.slice(0, 200)}`);

  if (opts.updateBody === false) return { commentAction, bodyUpdated: false, commentBody };

  const mrUrl = `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}`;
  const mrRes = await sendRequest(fetchImpl, mrUrl, 'GET', headers, timeoutMs);
  if (!mrRes.ok) return { commentAction, bodyUpdated: false, commentBody, warning: `Skipped MR description sync (GET ${mrRes.status}).` };

  const mr = JSON.parse(mrRes.text) as { readonly description?: string | null };
  const injected = injectPreviewUrlIntoBody(mr.description ?? '', opts.previewUrl, opts.manifestUrl);
  if (!injected.updated) return { commentAction, bodyUpdated: false, commentBody };

  const putRes = await sendRequest(fetchImpl, mrUrl, 'PUT', headers, timeoutMs, { description: injected.body });
  if (!putRes.ok) return { commentAction, bodyUpdated: false, commentBody, warning: `MR description preview-URL backfill skipped (PUT ${putRes.status}).` };

  return { commentAction, bodyUpdated: true, commentBody };
}

/** Upserts the idempotent preview comment and backfills the deployed preview URL into `## Testing Instructions`. */
export async function syncChangesetPreview(
  options: SyncChangesetPreviewOptions,
): Promise<SyncChangesetPreviewResult> {
  const marker = options.commentMarker ?? CHANGESET_COMMENT_MARKER;
  const commentBody = renderChangesetPreviewComment({
    previewUrl: options.previewUrl,
    manifestUrl: options.manifestUrl,
    commitSha: options.commitSha,
    subpaths: options.subpaths,
    retentionDays: options.retentionDays,
    retentionMechanism: options.retentionMechanism,
    verified: options.verified,
    commentMarker: marker,
  });

  if (options.dryRun) {
    return { commentAction: 'dry-run', bodyUpdated: false, commentBody };
  }

  if (options.target.provider === 'gitlab-mr') {
    return syncGitLabPreview(options, options.target, commentBody, marker);
  }

  return syncGitHubPreview(options, options.target, commentBody, marker);
}
