import type { HostingFetchLike } from './firebaseRestClient.ts';

/** Options for resolving the most recent `delivery:live-verified` commit SHA on a repository. */
export interface ResolveLastVerifiedOptions {
  readonly repo: string; readonly failedSha?: string; readonly token?: string;
  readonly apiBaseUrl?: string; readonly fetchImpl?: HostingFetchLike;
}

/** Resolved last-known-good verified commit SHA and provenance issue number. */
export interface LastVerifiedShaResult {
  readonly sha: string; readonly issueNumber: number; readonly source: 'comment' | 'body';
}

/** Options for opening an unmerged auto-revert PR via GitHub Git Data REST API. */
export interface OpenAutoRevertPrOptions {
  readonly repo: string; readonly failedSha: string; readonly baseBranch?: string;
  readonly issues?: readonly string[]; readonly reason?: string; readonly token?: string;
  readonly apiBaseUrl?: string; readonly fetchImpl?: HostingFetchLike;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

/** Outcome of `openAutoRevertPullRequest` (never auto-merges; fail-safe on HTTP 401/403). */
export interface AutoRevertPrResult {
  readonly ok: boolean; readonly prUrl?: string; readonly prNumber?: number; readonly branchName?: string;
  readonly revertCommitSha?: string; readonly haltedByKillSwitch?: boolean;
  readonly skippedPermission?: boolean; readonly status?: number; readonly reason?: string;
}

const SHA_PATTERN = /\b(?:sha|commit)[^0-9a-f]{1,8}([0-9a-f]{7,40})\b|`([0-9a-f]{7,40})`/gi;

/** Returns true when `AGENTIC_KILL_SWITCH` is enabled (`1` or `true`), halting autonomous mutations. */
export function isAgenticKillSwitchActive(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  const raw = env['AGENTIC_KILL_SWITCH']?.trim().toLowerCase();
  return raw === '1' || raw === 'true';
}

function extractVerifiedSha(text: string, failedSha?: string): string | null {
  const failedLower = failedSha?.trim().toLowerCase();
  for (const match of text.matchAll(SHA_PATTERN)) {
    const candidate = (match[1] ?? match[2] ?? '').toLowerCase();
    if (!candidate) continue;
    if (failedLower && (failedLower.startsWith(candidate) || candidate.startsWith(failedLower))) continue;
    return candidate;
  }
  return null;
}

async function ghRequest<T>(
  fetchImpl: HostingFetchLike, url: string, method: string, token?: string, body?: Record<string, unknown>,
): Promise<{ readonly ok: boolean; readonly status: number; readonly data?: T }> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetchImpl(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  return res.ok ? { ok: true, status: res.status, data: (text ? JSON.parse(text) : {}) as T } : { ok: false, status: res.status };
}

function failOrPermission(status: number, action: string): AutoRevertPrResult {
  if (status === 401 || status === 403) {
    return { ok: false, skippedPermission: true, status, reason: `Insufficient token scope to ${action}.` };
  }
  if (status === 404 && action.startsWith('create branch')) {
    return {
      ok: false,
      status,
      reason: `Failed to ${action} (404). Ensure the workflow grants contents: write or SYNC_TOKEN has repo write access.`,
    };
  }
  return { ok: false, status, reason: `Failed to ${action} (${status}).` };
}

/** Scans closed `delivery:live-verified` issues and comments to find the last-known-good SHA excluding `failedSha`. */
export async function resolveLastLiveVerifiedSha(options: ResolveLastVerifiedOptions): Promise<LastVerifiedShaResult | null> {
  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const token = options.token ?? process.env['SYNC_TOKEN'] ?? process.env['GITHUB_TOKEN'];
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const listUrl = `${apiBase}/repos/${options.repo}/issues?state=closed&labels=delivery:live-verified&sort=updated&direction=desc&per_page=20`;

  const listRes = await ghRequest<ReadonlyArray<{ readonly number: number; readonly body?: string }>>(fetchImpl, listUrl, 'GET', token);
  if (!listRes.ok || !listRes.data) return null;

  for (const issue of listRes.data) {
    const commentsRes = await ghRequest<ReadonlyArray<{ readonly body?: string }>>(
      fetchImpl, `${apiBase}/repos/${options.repo}/issues/${issue.number}/comments?per_page=30`, 'GET', token,
    );
    for (const comment of [...(commentsRes.data ?? [])].reverse()) {
      const sha = extractVerifiedSha(comment.body ?? '', options.failedSha);
      if (sha) return { sha, issueNumber: issue.number, source: 'comment' };
    }
    const bodySha = extractVerifiedSha(issue.body ?? '', options.failedSha);
    if (bodySha) return { sha: bodySha, issueNumber: issue.number, source: 'body' };
  }
  return null;
}

function buildRevertPrBody(failedSha: string, reason: string, issues: readonly string[]): string {
  const refs = issues.length > 0 ? `\n\nRelated issues: ${issues.map((id) => `#${id.replace(/^#/, '')}`).join(', ')}` : '';
  return [
    '## What Changed & Why It Matters',
    `Automated unmerged revert PR restoring the parent tree of \`${failedSha}\` after post-deploy verification failed (${reason}).${refs}`,
    '',
    '## Operational Readiness Checklist',
    '- [x] Automated rollback/revert path prepared (human review and merge required — Zone 1 gate)',
    '- [ ] Post-revert CI and live-origin regression verified after merge',
    '- [ ] Root cause documented before re-shipping the reverted change',
  ].join('\n');
}

/** Opens an unmerged conflict-free revert PR using the failed commit's parent tree; fail-safe on HTTP 401/403. */
export async function openAutoRevertPullRequest(options: OpenAutoRevertPrOptions): Promise<AutoRevertPrResult> {
  if (isAgenticKillSwitchActive(options.env)) {
    return { ok: false, haltedByKillSwitch: true, reason: 'AGENTIC_KILL_SWITCH is active; auto-revert PR halted.' };
  }

  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const token = options.token ?? process.env['SYNC_TOKEN'] ?? process.env['GITHUB_TOKEN'];
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const baseBranch = options.baseBranch ?? 'main';
  const shortSha = options.failedSha.slice(0, 8);
  const branchName = `revert/sha-${shortSha}`;

  const commitRes = await ghRequest<{ readonly parents?: ReadonlyArray<{ readonly sha: string }> }>(
    fetchImpl, `${apiBase}/repos/${options.repo}/commits/${encodeURIComponent(options.failedSha)}`, 'GET', token,
  );
  if (!commitRes.ok) return failOrPermission(commitRes.status, `read commit ${shortSha}`);

  const parentSha = commitRes.data?.parents?.[0]?.sha;
  if (!parentSha) return { ok: false, reason: `Commit ${shortSha} has no parent commit to revert to.` };

  const [parentGit, headRef] = await Promise.all([
    ghRequest<{ readonly tree?: { readonly sha: string } }>(fetchImpl, `${apiBase}/repos/${options.repo}/git/commits/${parentSha}`, 'GET', token),
    ghRequest<{ readonly object?: { readonly sha: string } }>(fetchImpl, `${apiBase}/repos/${options.repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`, 'GET', token),
  ]);
  const parentTreeSha = parentGit.data?.tree?.sha;
  const headSha = headRef.data?.object?.sha;
  if (!parentTreeSha || !headSha) return { ok: false, reason: 'Unable to resolve parent tree or base branch HEAD.' };

  const newCommit = await ghRequest<{ readonly sha: string }>(fetchImpl, `${apiBase}/repos/${options.repo}/git/commits`, 'POST', token, {
    message: `revert: restore parent of ${shortSha} after verification failure`, tree: parentTreeSha, parents: [headSha],
  });
  if (!newCommit.ok || !newCommit.data?.sha) return failOrPermission(newCommit.status, 'create revert commit');

  const refRes = await ghRequest(fetchImpl, `${apiBase}/repos/${options.repo}/git/refs`, 'POST', token, {
    ref: `refs/heads/${branchName}`, sha: newCommit.data.sha,
  });
  if (!refRes.ok && refRes.status !== 422) return failOrPermission(refRes.status, `create branch ${branchName}`);

  const prRes = await ghRequest<{ readonly html_url?: string; readonly number?: number }>(
    fetchImpl, `${apiBase}/repos/${options.repo}/pulls`, 'POST', token, {
      title: `revert: rollback ${shortSha} after verification failure`, head: branchName, base: baseBranch,
      body: buildRevertPrBody(options.failedSha, options.reason ?? 'Post-deploy live verification failed', options.issues ?? []),
    },
  );
  if (!prRes.ok) return failOrPermission(prRes.status, 'open revert PR');

  return { ok: true, prUrl: prRes.data?.html_url, prNumber: prRes.data?.number, branchName, revertCommitSha: newCommit.data.sha };
}
