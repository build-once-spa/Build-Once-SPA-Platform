import fs from 'node:fs';
import path from 'node:path';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { createDefaultHandoffLedgerProbe } from './handoffLedgerProbe.ts';
import {
  checkHandoffRequiredSections,
  checkSiblingHandoffPdf,
  findUnrecordedWorktrees,
  parseHandoffUpdatedHeader,
} from './handoffLedgerValidators.ts';
import type { HandoffCheckFinding, HandoffCheckInput, HandoffCheckReport } from './types/ledger.ts';

/** Default maximum allowed lag in minutes between local git mutations and `HANDOFF.md`. */
export const DEFAULT_MAX_LAG_MINUTES = 60;

/** Derives the sibling `.pdf` path for a `.md` handoff ledger file. */
export const resolveSiblingPdfPath = (handoffMdPath: string): string => {
  return /\.md$/i.test(handoffMdPath) ? handoffMdPath.replace(/\.md$/i, '.pdf') : `${handoffMdPath}.pdf`;
};

const computeLatestMutationMs = (
  targets: readonly string[],
  latestMutationMs: (target: string) => number | null,
): number | null => {
  const times = targets.map(latestMutationMs).filter((ms): ms is number => ms !== null);
  return times.length > 0 ? Math.max(...times) : null;
};

/** Evaluates `HANDOFF.md`, sibling `HANDOFF.pdf`, active worktrees, and mutation lag SLA. */
export const checkHandoffLedger = (input: HandoffCheckInput): HandoffCheckReport => {
  const probe = input.probe ?? createDefaultHandoffLedgerProbe();
  const maxLagMinutes = input.maxLagMinutes ?? DEFAULT_MAX_LAG_MINUTES;
  const strict = Boolean(input.strict);
  const handoffPath = path.resolve(input.rootDir, input.handoffPath ?? 'HANDOFF.md');
  const pdfPath = resolveSiblingPdfPath(handoffPath);

  const reposScanned = probe.discoverRepos(input.rootDir, input.repos);
  const worktrees = reposScanned.flatMap((repo) => probe.listWorktrees(repo));
  const mutationTargets = worktrees.length > 0 ? worktrees.map((wt) => wt.path) : reposScanned;
  const latestMutationMs = computeLatestMutationMs(mutationTargets, probe.latestMutationMs);
  const latestMutationAt = latestMutationMs !== null ? new Date(latestMutationMs).toISOString() : null;

  if (!fs.existsSync(handoffPath)) {
    const missingFinding: HandoffCheckFinding = {
      code: 'HANDOFF_MISSING',
      severity: 'error',
      message: `Handoff ledger not found at ${handoffPath}. Run \`build-once-agentic handoff checkpoint\`.`,
      path: handoffPath,
    };
    return {
      schemaVersion: '1.0',
      ok: false,
      exitCode: 1,
      strict,
      handoffPath,
      pdfPath,
      updatedAt: null,
      latestMutationAt,
      lagMinutes: null,
      maxLagMinutes,
      reposScanned,
      worktrees,
      unrecordedWorktrees: worktrees.filter((wt) => !wt.isMain && !wt.isBare),
      findings: [missingFinding],
    };
  }

  const markdown = fs.readFileSync(handoffPath, 'utf8');
  const mdStat = fs.statSync(handoffPath);
  const header = parseHandoffUpdatedHeader(markdown);
  const findings: HandoffCheckFinding[] = [];

  if (header === null) {
    findings.push({
      code: 'HANDOFF_UPDATED_HEADER_MISSING',
      severity: 'error',
      message: 'Missing `Updated: <ISO-8601>` header in HANDOFF.md.',
      path: handoffPath,
    });
  } else if (header.ms === null) {
    findings.push({
      code: 'HANDOFF_UPDATED_HEADER_INVALID',
      severity: 'error',
      message: `Invalid ISO-8601 timestamp in \`Updated:\` header: "${header.raw}".`,
      path: handoffPath,
    });
  }

  findings.push(...checkHandoffRequiredSections(markdown));
  findings.push(...checkSiblingHandoffPdf(pdfPath, mdStat.mtimeMs));

  const unrecordedWorktrees = findUnrecordedWorktrees(markdown, worktrees);
  for (const wt of unrecordedWorktrees) {
    findings.push({
      code: 'HANDOFF_UNRECORDED_WORKTREE',
      severity: strict ? INVARIANT_RATCHET_MODE.ERROR : INVARIANT_RATCHET_MODE.WARN,
      message: `Active worktree "${wt.path}" (${wt.branch ?? 'detached'}) in ${wt.repoName} is not recorded in HANDOFF.md.`,
      path: wt.path,
    });
  }

  const updatedMs = header?.ms ?? null;
  const lagMinutes = updatedMs !== null && latestMutationMs !== null
    ? Math.max(0, Math.round(((latestMutationMs - updatedMs) / 60_000) * 100) / 100)
    : null;

  if (lagMinutes !== null && lagMinutes > maxLagMinutes) {
    findings.push({
      code: 'HANDOFF_STALE_LAG',
      severity: 'error',
      message: `HANDOFF.md lags latest local git/worktree mutation by ${lagMinutes} min (max ${maxLagMinutes} min).`,
      path: handoffPath,
    });
  }

  const failed = findings.some((f) => f.severity === 'error') || (strict && findings.length > 0);
  return {
    schemaVersion: '1.0',
    ok: !failed,
    exitCode: failed ? 1 : 0,
    strict,
    handoffPath,
    pdfPath,
    updatedAt: header?.iso ?? null,
    latestMutationAt,
    lagMinutes,
    maxLagMinutes,
    reposScanned,
    worktrees,
    unrecordedWorktrees,
    findings,
  };
};
