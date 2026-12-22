import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { TrackerFetchLike } from './types.ts';

/** Per-repository hygiene compliance record returned by `auditRepoHygiene` (`PM-004`, `RFC-001 §10.4`). */
export interface RepoHygieneRecord {
  readonly repo: string;
  readonly isPrivate: boolean;
  readonly defaultBranch: string;
  readonly deleteBranchOnMerge: boolean;
  readonly rulesetStatus: 'active' | 'missing' | 'private-plan-hook-fallback';
  readonly findings: readonly string[];
}

/** Aggregate result emitted by `auditRepoHygiene`. */
export interface RepoHygieneAuditReport {
  readonly ok: boolean;
  readonly reposChecked: number;
  readonly findingCount: number;
  readonly results: readonly RepoHygieneRecord[];
}

/** Configuration inputs for `auditRepoHygiene`. */
export interface AuditRepoHygieneOptions {
  readonly repos: readonly string[];
  readonly apiBaseUrl?: string;
  readonly token?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly fetchImpl?: TrackerFetchLike;
}

interface GitHubRepoPayload {
  readonly private?: boolean;
  readonly default_branch?: string;
  readonly delete_branch_on_merge?: boolean;
}

interface GitHubRulesetSummary {
  readonly enforcement?: string;
  readonly target?: string;
  readonly current_user_can_bypass?: string;
}

async function resolveHeaders(
  repo: string,
  options: AuditRepoHygieneOptions,
): Promise<Record<string, string>> {
  const token = options.getToken ? await options.getToken(repo) : options.token;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
  };
  if (token?.trim()) headers['Authorization'] = `Bearer ${token.trim()}`;
  return headers;
}

async function auditSingleRepo(
  repo: string,
  apiBase: string,
  options: AuditRepoHygieneOptions,
  fetchFn: TrackerFetchLike,
): Promise<RepoHygieneRecord> {
  const headers = await resolveHeaders(repo, options);
  const repoRes = await fetchFn(`${apiBase}/repos/${repo}`, { method: 'GET', headers });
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

  const meta = JSON.parse(await repoRes.text()) as GitHubRepoPayload;
  const isPrivate = Boolean(meta.private);
  const defaultBranch = meta.default_branch ?? 'main';
  const deleteBranchOnMerge = Boolean(meta.delete_branch_on_merge);
  const findings: string[] = [];

  if (!deleteBranchOnMerge) {
    findings.push(`DELETE_BRANCH_ON_MERGE_DISABLED: ${repo} has delete_branch_on_merge=false (RFC-001 §10.4, PM-004).`);
  }

  const rsRes = await fetchFn(`${apiBase}/repos/${repo}/rulesets`, { method: 'GET', headers });
  let rulesetStatus: RepoHygieneRecord['rulesetStatus'] = 'missing';

  if (rsRes.status === 403 && isPrivate) {
    rulesetStatus = 'private-plan-hook-fallback';
  } else if (rsRes.ok) {
    const list = JSON.parse(await rsRes.text()) as readonly GitHubRulesetSummary[];
    const hasActiveBranchLock = list.some(
      (r) => r.enforcement === 'active' && r.target === 'branch' && r.current_user_can_bypass !== 'always',
    );
    rulesetStatus = hasActiveBranchLock ? 'active' : 'missing';
  }

  if (rulesetStatus === 'missing') {
    findings.push(`MISSING_MAIN_RULESET: ${repo} lacks an active Protect main Repository Ruleset (RFC-001 §10.4, PM-004).`);
  }

  return { repo, isPrivate, defaultBranch, deleteBranchOnMerge, rulesetStatus, findings };
}

/** Audits every listed GitHub repository for `delete_branch_on_merge=true` and active `Protect main` rulesets. */
export async function auditRepoHygiene(
  options: AuditRepoHygieneOptions,
): Promise<RepoHygieneAuditReport> {
  const apiBase = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const fetchFn: TrackerFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const results: RepoHygieneRecord[] = [];

  for (const rawRepo of options.repos) {
    const repo = rawRepo.trim();
    if (!repo) continue;
    results.push(await auditSingleRepo(repo, apiBase, options, fetchFn));
  }

  const findingCount = results.reduce((sum, item) => sum + item.findings.length, 0);
  return { ok: findingCount === 0, reposChecked: results.length, findingCount, results };
}

/** Formats a `RepoHygieneAuditReport` as a concise Markdown summary table. */
export function formatRepoHygieneMarkdown(report: RepoHygieneAuditReport): string {
  const header = `## Repo Hygiene Audit (${report.ok ? 'PASS' : 'FAIL'} — ${report.reposChecked} repos, ${report.findingCount} findings)\n`;
  const rows = report.results.map(
    (r) => `- ${r.repo}: delete_branch_on_merge=${String(r.deleteBranchOnMerge)} | ruleset=${r.rulesetStatus}${r.findings.length > 0 ? ` | findings=${r.findings.join('; ')}` : ''}`,
  );
  return `${header}\n${rows.join('\n')}\n`;
}
