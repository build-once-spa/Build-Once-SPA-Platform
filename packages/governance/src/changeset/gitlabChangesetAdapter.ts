import type { TrackerFetchLike } from '../tracker/types.ts';
import type { ChangesetFileDiff, ChangesetInput, ChangesetProviderAdapter, ChangesetRef } from './changesetTypes.ts';

/** Configuration options for `createGitLabChangesetAdapter`. */
export interface GitLabChangesetAdapterOptions {
  readonly token?: string;
  readonly tokenHeader?: 'Bearer' | 'PRIVATE-TOKEN';
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: TrackerFetchLike;
  readonly timeoutMs?: number;
}

interface RawGitLabChange {
  readonly new_path?: string;
  readonly old_path?: string;
  readonly diff?: string;
}

interface RawGitLabMrChanges {
  readonly title?: string;
  readonly description?: string | null;
  readonly web_url?: string;
  readonly source_branch?: string;
  readonly target_branch?: string;
  readonly labels?: readonly string[];
  readonly author?: { readonly username?: string };
  readonly changes?: readonly RawGitLabChange[];
}

function countUnifiedDiffLines(patch: string): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;

  for (const line of patch.split('\n')) {
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    if (line.startsWith('+')) additions += 1;
    else if (line.startsWith('-')) deletions += 1;
  }

  return { additions, deletions };
}

/** Creates a `ChangesetProviderAdapter` backed by GitLab Merge Requests REST v4 API. */
export function createGitLabChangesetAdapter(
  options: GitLabChangesetAdapterOptions = {},
): ChangesetProviderAdapter {
  const baseUrl = (options.apiBaseUrl ?? 'https://gitlab.com/api/v4').replace(/\/+$/, '');
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = options.timeoutMs ?? 10_000;
  const tokenHeader = options.tokenHeader ?? 'Bearer';

  return {
    provider: 'gitlab-mr',
    async getChangeset(ref: ChangesetRef): Promise<ChangesetInput> {
      if (ref.provider !== 'gitlab-mr') {
        throw new Error(`GitLabChangesetAdapter cannot handle provider "${ref.provider}".`);
      }

      const headers: Record<string, string> = { Accept: 'application/json' };
      if (options.token) {
        headers[tokenHeader === 'PRIVATE-TOKEN' ? 'PRIVATE-TOKEN' : 'Authorization'] =
          tokenHeader === 'PRIVATE-TOKEN' ? options.token : `Bearer ${options.token}`;
      }

      const encodedProject = encodeURIComponent(ref.projectPath);
      const url = `${baseUrl}/projects/${encodedProject}/merge_requests/${ref.iid}/changes`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
        const text = await res.text();
        if (!res.ok) throw new Error(`GitLab API HTTP ${res.status} for ${url}: ${text.slice(0, 200)}`);

        const mr = JSON.parse(text) as RawGitLabMrChanges;
        const changedFiles: ChangesetFileDiff[] = (mr.changes ?? [])
          .map((c) => {
            const filePath = c.new_path || c.old_path || '';
            const patch = c.diff ?? '';
            const counts = countUnifiedDiffLines(patch);
            return { path: filePath, additions: counts.additions, deletions: counts.deletions, patch };
          })
          .filter((f) => f.path.length > 0);

        return {
          provider: 'gitlab-mr',
          title: mr.title ?? '',
          body: mr.description ?? '',
          author: mr.author?.username ?? '',
          headBranch: mr.source_branch ?? '',
          baseBranch: mr.target_branch ?? '',
          labels: [...(mr.labels ?? [])],
          changedFiles,
          ...(mr.web_url ? { url: mr.web_url } : {}),
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
