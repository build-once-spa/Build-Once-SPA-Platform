import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import {
  DEFAULT_GITHUB_API_BASE_URL,
  isAgenticKillSwitchEnv,
  resolveDeployProcessEnv,
  resolveGitHubTokenEnv,
} from '../config/defaults.ts';
import type { HostingFetchLike } from './firebaseRestClient.ts';
import {
  buildRevertPrBody,
  extractVerifiedSha,
  failOrPermission,
  getNumField,
  getObjField,
  getStrField,
  ghRequest,
} from './rollbackGitHubClient.ts';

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

/** Returns true when `AGENTIC_KILL_SWITCH` is enabled (`1` or `true`), halting autonomous mutations. */
export const isAgenticKillSwitchActive = (env: Readonly<Record<string, string | undefined>> = resolveDeployProcessEnv()): boolean => {
  return isAgenticKillSwitchEnv(env);
};

/** Scans closed `delivery:live-verified` issues and comments to find the last-known-good SHA excluding `failedSha`. */
export const resolveLastLiveVerifiedSha = async (options: ResolveLastVerifiedOptions): Promise<LastVerifiedShaResult | null> => {
  const apiBase = (options.apiBaseUrl ?? DEFAULT_GITHUB_API_BASE_URL).replace(/\/+$/, '');
  const token = options.token ?? resolveGitHubTokenEnv();
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const listUrl = `${apiBase}/repos/${options.repo}/issues?state=closed&labels=delivery:live-verified&sort=updated&direction=desc&per_page=20`;

  const listRes = await ghRequest(fetchImpl, listUrl, HTTP_METHOD.GET, token);
  if (!listRes.ok || !Array.isArray(listRes.data)) return null;

  for (const issue of listRes.data) {
    const issueNumber = getNumField(issue, 'number');
    if (issueNumber === undefined) continue;

    const commentsRes = await ghRequest(
      fetchImpl, `${apiBase}/repos/${options.repo}/issues/${issueNumber}/comments?per_page=30`, HTTP_METHOD.GET, token,
    );
    const comments = Array.isArray(commentsRes.data) ? [...commentsRes.data].reverse() : [];
    for (const comment of comments) {
      const sha = extractVerifiedSha(getStrField(comment, 'body') ?? '', options.failedSha);
      if (sha) return { sha, issueNumber, source: 'comment' };
    }

    const bodySha = extractVerifiedSha(getStrField(issue, 'body') ?? '', options.failedSha);
    if (bodySha) return { sha: bodySha, issueNumber, source: 'body' };
  }
  return null;
};

/** Opens an unmerged conflict-free revert PR using the failed commit's parent tree; fail-safe on HTTP 401/403. */
export const openAutoRevertPullRequest = async (options: OpenAutoRevertPrOptions): Promise<AutoRevertPrResult> => {
  if (isAgenticKillSwitchActive(options.env)) {
    return {
      ok: false,
      haltedByKillSwitch: true,
      reason: 'AGENTIC_KILL_SWITCH is active; auto-revert PR halted.',
    };
  }

  const apiBase = (options.apiBaseUrl ?? DEFAULT_GITHUB_API_BASE_URL).replace(/\/+$/, '');
  const token = options.token ?? resolveGitHubTokenEnv();
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const baseBranch = options.baseBranch ?? 'main';
  const shortSha = options.failedSha.slice(0, 8);
  const branchName = `revert/sha-${shortSha}`;

  const commitRes = await ghRequest(
    fetchImpl, `${apiBase}/repos/${options.repo}/commits/${encodeURIComponent(options.failedSha)}`, HTTP_METHOD.GET, token,
  );
  if (!commitRes.ok) return failOrPermission(commitRes.status, `read commit ${shortSha}`);

  const parents = getObjField(commitRes.data, 'parents');
  const firstParent = Array.isArray(parents) ? parents[0] : undefined;
  const parentSha = getStrField(firstParent, 'sha');
  if (!parentSha) return { ok: false, reason: `Commit ${shortSha} has no parent commit to revert to.` };

  const [parentGit, headRef] = await Promise.all([
    ghRequest(fetchImpl, `${apiBase}/repos/${options.repo}/git/commits/${parentSha}`, HTTP_METHOD.GET, token),
    ghRequest(fetchImpl, `${apiBase}/repos/${options.repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`, HTTP_METHOD.GET, token),
  ]);
  const parentTreeSha = getStrField(getObjField(parentGit.data, 'tree'), 'sha');
  const headSha = getStrField(getObjField(headRef.data, 'object'), 'sha');
  if (!parentTreeSha || !headSha) return { ok: false, reason: 'Unable to resolve parent tree or base branch HEAD.' };

  const newCommit = await ghRequest(fetchImpl, `${apiBase}/repos/${options.repo}/git/commits`, HTTP_METHOD.POST, token, {
    message: `revert: restore parent of ${shortSha} after verification failure`, tree: parentTreeSha, parents: [headSha],
  });
  const revertCommitSha = getStrField(newCommit.data, 'sha');
  if (!newCommit.ok || !revertCommitSha) return failOrPermission(newCommit.status, 'create revert commit');

  const refRes = await ghRequest(fetchImpl, `${apiBase}/repos/${options.repo}/git/refs`, HTTP_METHOD.POST, token, {
    ref: `refs/heads/${branchName}`, sha: revertCommitSha,
  });
  if (!refRes.ok && refRes.status !== 422) return failOrPermission(refRes.status, `create branch ${branchName}`);

  const prRes = await ghRequest(
    fetchImpl, `${apiBase}/repos/${options.repo}/pulls`, HTTP_METHOD.POST, token, {
    title: `revert: rollback ${shortSha} after verification failure`, head: branchName, base: baseBranch,
    body: buildRevertPrBody(options.failedSha, options.reason ?? 'Post-deploy live verification failed', options.issues ?? []),
  },
  );
  if (!prRes.ok) return failOrPermission(prRes.status, 'open revert PR');

  const prUrl = getStrField(prRes.data, 'html_url');
  const prNumber = getNumField(prRes.data, 'number');
  return {
    ok: true,
    ...(prUrl !== undefined ? { prUrl } : {}),
    ...(prNumber !== undefined ? { prNumber } : {}),
    branchName,
    revertCommitSha,
  };
};
