import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { HTTP_DEFAULTS } from '../tracker/httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../tracker/providerDefaults.ts';
import type { TrackerFetchLike } from '../tracker/types/tracker.ts';
import type {
  ChangesetFileDiff,
  ChangesetInput,
  ChangesetProviderAdapter,
  ChangesetRef,
} from './types.ts';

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

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const strOrUndef = (value: unknown): string | undefined => {
  return typeof value === 'string' ? value : undefined;
};

const parseGitLabMrChanges = (raw: unknown): RawGitLabMrChanges => {
  if (!isRecord(raw)) return {};

  const title = strOrUndef(raw['title']);
  const webUrl = strOrUndef(raw['web_url']);
  const sourceBranch = strOrUndef(raw['source_branch']);
  const targetBranch = strOrUndef(raw['target_branch']);

  const labels = Array.isArray(raw['labels'])
    ? raw['labels'].filter((l): l is string => typeof l === 'string')
    : undefined;
  const username = isRecord(raw['author']) ? strOrUndef(raw['author']['username']) : undefined;
  const author = isRecord(raw['author']) ? (username === undefined ? {} : { username }) : undefined;

  const changes = Array.isArray(raw['changes'])
    ? raw['changes'].filter(isRecord).map((c) => {
      const newPath = strOrUndef(c['new_path']);
      const oldPath = strOrUndef(c['old_path']);
      const diff = strOrUndef(c['diff']);
      return {
        ...(newPath === undefined ? {} : { new_path: newPath }),
        ...(oldPath === undefined ? {} : { old_path: oldPath }),
        ...(diff === undefined ? {} : { diff }),
      };
    })
    : undefined;

  return {
    ...(title === undefined ? {} : { title }),
    description: typeof raw['description'] === 'string' ? raw['description'] : null,
    ...(webUrl === undefined ? {} : { web_url: webUrl }),
    ...(sourceBranch === undefined ? {} : { source_branch: sourceBranch }),
    ...(targetBranch === undefined ? {} : { target_branch: targetBranch }),
    ...(labels === undefined ? {} : { labels }),
    ...(author === undefined ? {} : { author }),
    ...(changes === undefined ? {} : { changes }),
  };
};

const countUnifiedDiffLines = (patch: string): { additions: number; deletions: number } => {
  let additions = 0;
  let deletions = 0;

  for (const line of patch.split('\n')) {
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    if (line.startsWith('+')) additions += 1;
    else if (line.startsWith('-')) deletions += 1;
  }

  return { additions, deletions };
};

/** Creates a `ChangesetProviderAdapter` backed by GitLab Merge Requests REST v4 API. */
export const createGitLabChangesetAdapter = (
  options: GitLabChangesetAdapterOptions = {},
): ChangesetProviderAdapter => {
  const baseUrl = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.gitlabApiBaseUrl).replace(/\/+$/, '');
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
  const tokenHeader = options.tokenHeader ?? 'Bearer';

  return {
    provider: 'gitlab-mr',
    async getChangeset(ref: ChangesetRef): Promise<ChangesetInput> {
      if (ref.provider !== 'gitlab-mr') {
        throw new Error(`GitLabChangesetAdapter cannot handle provider "${ref.provider}".`);
      }

      const headers: Record<string, string> = { Accept: CONTENT_TYPE.JSON };
      if (options.token) {
        headers[tokenHeader === 'PRIVATE-TOKEN' ? 'PRIVATE-TOKEN' : 'Authorization'] =
          tokenHeader === 'PRIVATE-TOKEN' ? options.token : `Bearer ${options.token}`;
      }

      const encodedProject = encodeURIComponent(ref.projectPath);
      const url = `${baseUrl}/projects/${encodedProject}/merge_requests/${ref.iid}/changes`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetchImpl(url, {
          method: HTTP_METHOD.GET,
          headers,
          signal: controller.signal,
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`GitLab API HTTP ${res.status} for ${url}: ${text.slice(0, 200)}`);

        const parsed: unknown = JSON.parse(text);
        const mr = parseGitLabMrChanges(parsed);
        const changedFiles: ChangesetFileDiff[] = (mr.changes ?? [])
          .map((c) => {
            const filePath = c.new_path || c.old_path || '';
            const patch = c.diff ?? '';
            const counts = countUnifiedDiffLines(patch);
            return {
              path: filePath,
              additions: counts.additions,
              deletions: counts.deletions,
              patch,
            };
          })
          .filter((f) => f.path.length > 0);

        return {
          provider: 'gitlab-mr', title: mr.title ?? '', body: mr.description ?? '',
          author: mr.author?.username ?? '', headBranch: mr.source_branch ?? '',
          baseBranch: mr.target_branch ?? '', labels: [...(mr.labels ?? [])],
          changedFiles, ...(mr.web_url ? { url: mr.web_url } : {}),
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
};
