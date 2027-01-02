import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import type { GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';

/** Per-repository hygiene compliance record returned by `auditRepoHygiene` (`PM-004`, `RFC-001 §10.4`). */
export interface RepoHygieneRecord {
  readonly repo: string;
  readonly isPrivate: boolean;
  readonly defaultBranch: string;
  readonly deleteBranchOnMerge: boolean;
  readonly rulesetStatus: 'active' | 'missing' | 'private-plan-hook-fallback';
  readonly homepage?: string | null;
  readonly description?: string | null;
  readonly findings: readonly string[];
}

/** Configuration inputs for `auditRepoHygiene`. */
export interface AuditRepoHygieneOptions {
  readonly repos: readonly string[];
  readonly apiBaseUrl?: string;
  readonly token?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly fetchImpl?: TrackerFetchLike;
  readonly expectedHomepage?: string;
  readonly expectedHomepages?: Readonly<Record<string, string>>;
  readonly forbiddenDescriptionTerms?: readonly string[];
}

interface GitHubRepoPayload {
  readonly private: boolean;
  readonly default_branch: string;
  readonly delete_branch_on_merge: boolean;
  readonly homepage: string | null;
  readonly description: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseRepoPayload = (raw: unknown): GitHubRepoPayload => {
  if (!isRecord(raw)) {
    return {
      private: false,
      default_branch: 'main',
      delete_branch_on_merge: false,
      homepage: null,
      description: null,
    };
  }
  return {
    private: Boolean(raw['private']),
    default_branch: typeof raw['default_branch'] === 'string' ? raw['default_branch'] : 'main',
    delete_branch_on_merge: Boolean(raw['delete_branch_on_merge']),
    homepage: typeof raw['homepage'] === 'string' ? raw['homepage'] : null,
    description: typeof raw['description'] === 'string' ? raw['description'] : null,
  };
};

const normalizeHomepage = (value: string | null | undefined): string => {
  return (value ?? '').trim().replace(/\/+$/, '').toLowerCase();
};

const auditAboutMetadata = (
  repo: string,
  meta: GitHubRepoPayload,
  options: AuditRepoHygieneOptions,
): readonly string[] => {
  const findings: string[] = [];
  const expectedHomepage = options.expectedHomepages?.[repo] ?? options.expectedHomepage;
  if (expectedHomepage !== undefined && normalizeHomepage(meta.homepage) !== normalizeHomepage(expectedHomepage)) {
    const actual = meta.homepage?.trim() ? `"${meta.homepage}"` : 'missing';
    findings.push(`HOMEPAGE_DRIFT: ${repo} homepage is ${actual} (expected "${expectedHomepage}").`);
  }

  const description = (meta.description ?? '').trim();
  const lowerDescription = description.toLowerCase();
  const matchedTerms = (options.forbiddenDescriptionTerms ?? [])
    .map((term) => term.trim())
    .filter((term) => term.length > 0 && lowerDescription.includes(term.toLowerCase()));
  if (matchedTerms.length > 0) {
    findings.push(`FORBIDDEN_DESCRIPTION_TERM: ${repo} description contains stale/provider-specific term(s): ${matchedTerms.map((term) => `"${term}"`).join(', ')}.`);
  }
  return findings;
};

const resolveHeaders = async (repo: string, options: AuditRepoHygieneOptions): Promise<Record<string, string>> => {
  const token = options.getToken ? await options.getToken(repo) : options.token;
  const headers: Record<string, string> = { Accept: CONTENT_TYPE.GITHUB_JSON, 'User-Agent': USER_AGENT };
  if (token?.trim()) headers['Authorization'] = `Bearer ${token.trim()}`;
  return headers;
};

/** Fetches and audits one GitHub repository's merge, ruleset, and About metadata hygiene. */
export const auditSingleRepoHygiene = async (
  repo: string,
  apiBase: string,
  options: AuditRepoHygieneOptions,
  fetchFn: TrackerFetchLike,
): Promise<RepoHygieneRecord> => {
  const headers = await resolveHeaders(repo, options);
  const repoRes = await fetchFn(`${apiBase}/repos/${repo}`, { method: HTTP_METHOD.GET, headers });
  if (!repoRes.ok) {
    return {
      repo,
      isPrivate: false,
      defaultBranch: 'main',
      deleteBranchOnMerge: false,
      rulesetStatus: 'missing',
      findings: [`REPO_FETCH_FAILED: GET /repos/${repo} returned HTTP ${repoRes.status}`],
    };
  }

  const parsedMeta: unknown = JSON.parse(await repoRes.text());
  const meta = parseRepoPayload(parsedMeta);
  const findings: string[] = [];

  if (!meta.delete_branch_on_merge) {
    findings.push(`DELETE_BRANCH_ON_MERGE_DISABLED: ${repo} has delete_branch_on_merge=false (RFC-001 §10.4, PM-004).`);
  }
  findings.push(...auditAboutMetadata(repo, meta, options));

  const rsRes = await fetchFn(`${apiBase}/repos/${repo}/rulesets`, { method: HTTP_METHOD.GET, headers });
  let rulesetStatus: RepoHygieneRecord['rulesetStatus'] = 'missing';

  if (rsRes.status === 403 && meta.private) {
    rulesetStatus = 'private-plan-hook-fallback';
  } else if (rsRes.ok) {
    const rawList: unknown = JSON.parse(await rsRes.text());
    const list = Array.isArray(rawList) ? rawList.filter(isRecord) : [];
    const hasActiveBranchLock = list.some(
      (r) => r['enforcement'] === 'active' && r['target'] === 'branch' && r['current_user_can_bypass'] !== 'always',
    );
    rulesetStatus = hasActiveBranchLock ? 'active' : 'missing';
  }

  if (rulesetStatus === 'missing') {
    findings.push(`MISSING_MAIN_RULESET: ${repo} lacks an active Protect main Repository Ruleset (RFC-001 §10.4, PM-004).`);
  }

  return {
    repo,
    isPrivate: meta.private,
    defaultBranch: meta.default_branch,
    deleteBranchOnMerge: meta.delete_branch_on_merge,
    rulesetStatus,
    homepage: meta.homepage,
    description: meta.description,
    findings,
  };
};
