import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { evaluateDocBudget } from '#scaffolds/docBudget.ts';
import { checkRepoScaffolds, planRepoScaffolds, syncRepoScaffolds } from '#scaffolds/repoSync.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Handles `build-once-gov repo <sync|check>` for generated CI workflows and PR templates. */
export const handleRepoCommand = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const sub = event.args?.[0];
  if (sub !== 'sync' && sub !== 'check') {
    return createGovFailure('Invalid Usage', 'Usage: build-once-gov repo <sync|check> [--root <dir>] [--config <path>] [--dry-run] [--compact]', HTTP_STATUS.BAD_REQUEST);
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const compact = Boolean(event.flags['compact']);

  if (planRepoScaffolds(loaded.config).length === 0) {
    return createGovFailure(
      'Missing Config',
      'No repoScaffolds targets configured in build-once-spa.config.*',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  if (sub === 'sync') {
    const report = syncRepoScaffolds(rootDir, loaded.config, { dryRun: Boolean(event.flags['dry-run']) });
    const rawText = compact
      ? `PASS repo sync: written=${report.written.length} unchanged=${report.unchanged.length}`
      : undefined;
    return createGovSuccess('Repository scaffolds synchronized', report, HTTP_STATUS.OK, rawText);
  }

  const report = checkRepoScaffolds(rootDir, loaded.config);
  const rawText = compact
    ? report.ok
      ? `PASS repo check: ${report.checked} file(s) in sync`
      : `FAIL repo check: ${report.drift.map((d) => `${d.status} ${d.path}`).join(', ')}`
    : undefined;

  if (!report.ok) {
    return createGovFailure('Scaffold Drift', 'Generated workflows or PR template have drifted from config.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess('Repository scaffolds verified', report, HTTP_STATUS.OK, rawText);
};

/** Handles `build-once-gov check-doc-budget` against Markdown word limits. */
export const handleCheckDocBudget = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const maxWords = getOptionalNumberFlag(event.flags, 'max-words');
  const report = evaluateDocBudget(rootDir, loaded.config.docBudget, maxWords);
  const compact = Boolean(event.flags['compact']);

  const rawText = compact
    ? report.ok
      ? `PASS check-doc-budget: ${report.filesChecked} file(s) <= ${report.maxWords} words`
      : `FAIL check-doc-budget: ${report.violations.map((v) => `${v.path} (${v.words}/${v.maxWords})`).join(', ')}`
    : undefined;

  if (!report.ok) {
    return createGovFailure('Doc Budget Exceeded', 'One or more Markdown files exceed the word budget.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess('Markdown doc budget verified', report, HTTP_STATUS.OK, rawText);
};
