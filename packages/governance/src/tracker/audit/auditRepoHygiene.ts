import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import {
  auditSingleRepoHygiene,
  type AuditRepoHygieneOptions,
  type RepoHygieneRecord,
} from './auditRepoHygieneFetch.ts';

export type { AuditRepoHygieneOptions, RepoHygieneRecord };

/** Aggregate result emitted by `auditRepoHygiene`. */
export interface RepoHygieneAuditReport {
  readonly ok: boolean;
  readonly reposChecked: number;
  readonly findingCount: number;
  readonly results: readonly RepoHygieneRecord[];
}

/** Audits every listed GitHub repository for `delete_branch_on_merge=true` and active `Protect main` rulesets. */
export const auditRepoHygiene = async (
  options: AuditRepoHygieneOptions,
): Promise<RepoHygieneAuditReport> => {
  const apiBase = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const fetchFn: TrackerFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));
  const results: RepoHygieneRecord[] = [];

  for (const rawRepo of options.repos) {
    const repo = rawRepo.trim();
    if (!repo) continue;
    results.push(await auditSingleRepoHygiene(repo, apiBase, options, fetchFn));
  }

  const findingCount = results.reduce((sum, item) => sum + item.findings.length, 0);
  return {
    ok: findingCount === 0,
    reposChecked: results.length,
    findingCount,
    results,
  };
};

/** Formats a `RepoHygieneAuditReport` as a concise Markdown summary table. */
export const formatRepoHygieneMarkdown = (report: RepoHygieneAuditReport): string => {
  const header = `## Repo Hygiene Audit (${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} — ${report.reposChecked} repos, ${report.findingCount} findings)\n`;
  const rows = report.results.map(
    (r) => `- ${r.repo}: delete_branch_on_merge=${String(r.deleteBranchOnMerge)} | ruleset=${r.rulesetStatus}${r.findings.length > 0 ? ` | findings=${r.findings.join('; ')}` : ''}`,
  );
  return `${header}\n${rows.join('\n')}\n`;
};
