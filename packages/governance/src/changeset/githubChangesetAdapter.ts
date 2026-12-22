import type { TrackerFetchLike } from '../tracker/types.ts';
import type { ChangesetFileDiff, ChangesetInput, ChangesetProviderAdapter, ChangesetRef } from './changesetTypes.ts';

/** Configuration options for `createGitHubChangesetAdapter`. */
export interface GitHubChangesetAdapterOptions {
  readonly token?: string;
  readonly getToken?: (owner: string) => Promise<string>;
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: TrackerFetchLike;
  readonly timeoutMs?: number;
}

interface RawGitHubPr {
  readonly title?: string;
  readonly body?: string | null;
  readonly html_url?: string;
  readonly user?: { readonly login?: string };
  readonly head?: { readonly ref?: string };
  readonly base?: { readonly ref?: string };
  readonly labels?: readonly { readonly name?: string }[];
}

interface RawGitHubFile {
  readonly filename?: string;
  readonly additions?: number;
  readonly deletions?: number;
  readonly patch?: string;
}

async function fetchJson<T>(
  url: string,
  headers: Record<string, string>,
  fetchImpl: TrackerFetchLike,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
    const text = await res.text();
    if (!res.ok) throw new Error(`GitHub API HTTP ${res.status} for ${url}: ${text.slice(0, 200)}`);

    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Creates a `ChangesetProviderAdapter` backed by GitHub Pull Requests REST API. */
export function createGitHubChangesetAdapter(
  options: GitHubChangesetAdapterOptions = {},
): ChangesetProviderAdapter {
  const baseUrl = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const fetchImpl: TrackerFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    provider: 'github-pr',
    async getChangeset(ref: ChangesetRef): Promise<ChangesetInput> {
      if (ref.provider !== 'github-pr') {
        throw new Error(`GitHubChangesetAdapter cannot handle provider "${ref.provider}".`);
      }

      const token = options.getToken ? await options.getToken(ref.owner) : options.token;
      const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'build-once-spa-governance',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const prUrl = `${baseUrl}/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}/pulls/${ref.number}`;
      const [pr, files] = await Promise.all([
        fetchJson<RawGitHubPr>(prUrl, headers, fetchImpl, timeoutMs),
        fetchJson<readonly RawGitHubFile[]>(`${prUrl}/files?per_page=100`, headers, fetchImpl, timeoutMs),
      ]);

      const changedFiles: ChangesetFileDiff[] = files
        .filter((f) => typeof f.filename === 'string' && f.filename.length > 0)
        .map((f) => ({
          path: f.filename ?? '',
          additions: f.additions ?? 0,
          deletions: f.deletions ?? 0,
          ...(f.patch === undefined ? {} : { patch: f.patch }),
        }));

      return {
        provider: 'github-pr',
        title: pr.title ?? '',
        body: pr.body ?? '',
        author: pr.user?.login ?? '',
        headBranch: pr.head?.ref ?? '',
        baseBranch: pr.base?.ref ?? '',
        labels: (pr.labels ?? []).map((l) => l.name ?? '').filter(Boolean),
        changedFiles,
        ...(pr.html_url ? { url: pr.html_url } : {}),
      };
    },
  };
}
