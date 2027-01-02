import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { HTTP_DEFAULTS } from '#tracker/httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '#tracker/providerDefaults.ts';
import type { TrackerFetchLike } from '#tracker/types/tracker.ts';
import {
  buildGithubPreviewHeaders,
  findMarkedCommentId,
  readStringField,
  sendPreviewRequest,
  type SyncChangesetPreviewOptions,
  type SyncChangesetPreviewResult,
  type SyncPreviewTarget,
} from './previewSyncHttp.ts';
import { injectPreviewUrlIntoBody } from '../previewTestingCheck.ts';

export type {
  SyncChangesetPreviewOptions,
  SyncChangesetPreviewResult,
  SyncPreviewTarget,
};

/** Syncs the idempotent preview comment and testing URL onto a GitHub pull request. */
export const syncGitHubPreview = async (
  opts: SyncChangesetPreviewOptions,
  target: Extract<SyncPreviewTarget, { readonly provider: 'github-pr' }>,
  commentBody: string,
  marker: string,
): Promise<SyncChangesetPreviewResult> => {
  const fetchImpl: TrackerFetchLike = opts.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = opts.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const baseUrl = (opts.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  const primaryToken = opts.getToken ? await opts.getToken(target.owner) : opts.token;
  const headers = buildGithubPreviewHeaders(primaryToken);

  const issueCommentsUrl = `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/${target.number}/comments?per_page=100`;
  const listRes = await sendPreviewRequest(fetchImpl, issueCommentsUrl, HTTP_METHOD.GET, headers, timeoutMs);
  if (!listRes.ok) throw new Error(`GitHub list comments failed (${listRes.status}): ${listRes.text.slice(0, 200)}`);

  const existingId = findMarkedCommentId(listRes.text, marker);
  const commentAction: 'created' | 'updated' = existingId !== undefined ? 'updated' : 'created';
  const commentUrl = existingId !== undefined
    ? `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/comments/${existingId}`
    : `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/issues/${target.number}/comments`;
  const upsertRes = await sendPreviewRequest(fetchImpl, commentUrl, existingId !== undefined ? HTTP_METHOD.PATCH : HTTP_METHOD.POST, headers, timeoutMs, { body: commentBody });
  if (!upsertRes.ok) throw new Error(`GitHub upsert preview comment failed (${upsertRes.status}): ${upsertRes.text.slice(0, 200)}`);

  if (opts.updateBody === false) return { commentAction, bodyUpdated: false, commentBody };

  const prUrl = `${baseUrl}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/pulls/${target.number}`;
  const prRes = await sendPreviewRequest(fetchImpl, prUrl, HTTP_METHOD.GET, headers, timeoutMs);
  if (!prRes.ok) {
    return {
      commentAction,
      bodyUpdated: false,
      commentBody,
      warning: `Skipped PR body sync (GET ${prRes.status}).`,
    };
  }

  const injected = injectPreviewUrlIntoBody(readStringField(prRes.text, 'body'), opts.previewUrl, opts.manifestUrl);
  if (!injected.updated) return { commentAction, bodyUpdated: false, commentBody };

  let patchRes = await sendPreviewRequest(fetchImpl, prUrl, HTTP_METHOD.PATCH, headers, timeoutMs, { body: injected.body });
  if (!patchRes.ok && (patchRes.status === 401 || patchRes.status === 403) && opts.fallbackToken && opts.fallbackToken !== primaryToken) {
    patchRes = await sendPreviewRequest(fetchImpl, prUrl, HTTP_METHOD.PATCH, buildGithubPreviewHeaders(opts.fallbackToken), timeoutMs, { body: injected.body });
  }

  if (!patchRes.ok) {
    return {
      commentAction,
      bodyUpdated: false,
      commentBody,
      warning: `PR body preview-URL backfill skipped (PATCH ${patchRes.status}).`,
    };
  }

  return { commentAction, bodyUpdated: true, commentBody };
};

/** Syncs the idempotent preview note and testing URL onto a GitLab merge request. */
export const syncGitLabPreview = async (
  opts: SyncChangesetPreviewOptions,
  target: Extract<SyncPreviewTarget, { readonly provider: 'gitlab-mr' }>,
  commentBody: string,
  marker: string,
): Promise<SyncChangesetPreviewResult> => {
  const fetchImpl: TrackerFetchLike = opts.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = opts.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const baseUrl = (opts.apiBaseUrl ?? PROVIDER_DEFAULTS.gitlabApiBaseUrl).replace(/\/+$/, '');
  const encoded = encodeURIComponent(target.projectPath);
  const headers: Record<string, string> = { Accept: CONTENT_TYPE.JSON, ...(opts.token ? { 'PRIVATE-TOKEN': opts.token } : {}) };

  const notesUrl = `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes?per_page=100`;
  const listRes = await sendPreviewRequest(fetchImpl, notesUrl, HTTP_METHOD.GET, headers, timeoutMs);
  if (!listRes.ok) throw new Error(`GitLab list notes failed (${listRes.status}): ${listRes.text.slice(0, 200)}`);

  const existingId = findMarkedCommentId(listRes.text, marker);
  const commentAction: 'created' | 'updated' = existingId !== undefined ? 'updated' : 'created';
  const noteUrl = existingId !== undefined
    ? `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes/${existingId}`
    : `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}/notes`;
  const upsertRes = await sendPreviewRequest(fetchImpl, noteUrl, existingId !== undefined ? HTTP_METHOD.PUT : HTTP_METHOD.POST, headers, timeoutMs, { body: commentBody });
  if (!upsertRes.ok) throw new Error(`GitLab upsert preview note failed (${upsertRes.status}): ${upsertRes.text.slice(0, 200)}`);

  if (opts.updateBody === false) return { commentAction, bodyUpdated: false, commentBody };

  const mrUrl = `${baseUrl}/projects/${encoded}/merge_requests/${target.iid}`;
  const mrRes = await sendPreviewRequest(fetchImpl, mrUrl, HTTP_METHOD.GET, headers, timeoutMs);
  if (!mrRes.ok) return {
    commentAction,
    bodyUpdated: false,
    commentBody,
    warning: `Skipped MR description sync (GET ${mrRes.status}).`,
  };

  const injected = injectPreviewUrlIntoBody(readStringField(mrRes.text, 'description'), opts.previewUrl, opts.manifestUrl);
  if (!injected.updated) return { commentAction, bodyUpdated: false, commentBody };

  const putRes = await sendPreviewRequest(fetchImpl, mrUrl, HTTP_METHOD.PUT, headers, timeoutMs, { description: injected.body });
  if (!putRes.ok) return {
    commentAction,
    bodyUpdated: false,
    commentBody,
    warning: `MR description preview-URL backfill skipped (PUT ${putRes.status}).`,
  };

  return { commentAction, bodyUpdated: true, commentBody };
};
