import { createBoardGraphQlContext, formatScopeDiagnostic, runBoardGraphQl } from './boardGraphqlClient.ts';
import type { DiscoverRepositoriesOptions, RepoDiscoveryReport } from './types.ts';

export { createBoardGraphQlContext, formatScopeDiagnostic, runBoardGraphQl };

/** Default GitHub owners scanned when `--owners` and `--repos` are both omitted. */
export const DEFAULT_BOARD_UPSERT_OWNERS: readonly string[] = ['bbcawodu', 'build-once-spa', 'openwebclient'];

const OWNER_REPOS_QUERY =
  'query($owner:String!,$cursor:String){repositoryOwner(login:$owner){repositories(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{nameWithOwner isArchived}}}}';
const REPO_SLUG_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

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
  let excludedCount = 0;
  let archivedSkippedCount = 0;

  for (const slug of explicitRepos) {
    if (!REPO_SLUG_RE.test(slug)) {
      errors.push(`Invalid repository slug "${slug}" (expected owner/repo).`);
      continue;
    }
    if (excludeSet.has(slug.toLowerCase())) {
      excludedCount += 1;
      continue;
    }
    seen.set(slug.toLowerCase(), slug);
  }

  for (const owner of owners) {
    const token = await resolveOwnerToken(options, owner);
    let cursor: string | null = null;
    for (let page = 0; page < 50; page += 1) {
      const res = await runBoardGraphQl(ctx, token, OWNER_REPOS_QUERY, { owner, cursor }, `owner "${owner}" discovery`);
      if (!res.ok) {
        errors.push(res.error ?? `Failed discovering repositories for "${owner}"`);
        break;
      }
      const ownerNode = isRecord(res.data?.['repositoryOwner']) ? res.data['repositoryOwner'] : undefined;
      const repoConn = ownerNode && isRecord(ownerNode['repositories']) ? ownerNode['repositories'] : undefined;
      if (!repoConn) {
        errors.push(`GitHub owner "${owner}" not found or inaccessible.`);
        break;
      }

      for (const node of Array.isArray(repoConn['nodes']) ? repoConn['nodes'].filter(isRecord) : []) {
        const slug = typeof node['nameWithOwner'] === 'string' ? node['nameWithOwner'] : '';
        if (!slug) continue;
        if (!includeArchived && node['isArchived'] === true) {
          archivedSkippedCount += 1;
          continue;
        }
        if (excludeSet.has(slug.toLowerCase())) {
          excludedCount += 1;
          continue;
        }
        seen.set(slug.toLowerCase(), slug);
      }
      const pageInfo = isRecord(repoConn['pageInfo']) ? repoConn['pageInfo'] : undefined;
      if (pageInfo?.['hasNextPage'] === true && typeof pageInfo['endCursor'] === 'string') cursor = pageInfo['endCursor'];
      else break;
    }
  }
  return {
    ok: errors.length === 0,
    repos: [...seen.values()],
    excludedCount,
    archivedSkippedCount,
    errors,
  };
};
