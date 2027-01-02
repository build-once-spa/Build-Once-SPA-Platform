import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { syncWorkspace } from '#workspace/workspaceSync.ts';
import { getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

/** Handles `build-once-gov workspace sync [--check | --apply] [--root <dir>] [--compact]`. */
export const handleWorkspaceCommand = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const sub = event.args?.[0];
  if (sub !== 'sync') {
    return createGovFailure(
      'Invalid Usage',
      'Usage: build-once-gov workspace sync [--check | --apply] [--root <dir>] [--compact]',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  if (event.flags['check'] && event.flags['apply']) {
    return createGovFailure('Invalid Usage', 'Specify either --check or --apply, not both.', HTTP_STATUS.BAD_REQUEST);
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const mode = event.flags['apply'] ? 'apply' : 'check';
  const compact = Boolean(event.flags['compact']);
  const report = syncWorkspace(rootDir, { mode });

  const rawText = compact
    ? `${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} workspace sync (${report.mode}): pruned=${report.mode === 'apply' ? report.prunedBranches.length : report.plannedPruneBranches.length} skipped=${report.skipped.length}`
    : undefined;

  if (!report.ok) {
    return createGovFailure('Workspace Sync Failed', 'Workspace sync encountered errors.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess(
    mode === 'apply' ? 'Workspace sync applied' : 'Workspace sync check completed',
    report,
    HTTP_STATUS.OK,
    rawText,
  );
};
