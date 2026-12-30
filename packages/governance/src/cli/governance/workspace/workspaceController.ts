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
      400,
    );
  }

  if (event.flags['check'] && event.flags['apply']) {
    return createGovFailure('Invalid Usage', 'Specify either --check or --apply, not both.', 400);
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const mode = event.flags['apply'] ? 'apply' : 'check';
  const compact = Boolean(event.flags['compact']);
  const report = syncWorkspace(rootDir, { mode });

  const rawText = compact
    ? `${report.ok ? 'PASS' : 'FAIL'} workspace sync (${report.mode}): pruned=${report.mode === 'apply' ? report.prunedBranches.length : report.plannedPruneBranches.length} skipped=${report.skipped.length}`
    : undefined;

  if (!report.ok) {
    return createGovFailure('Workspace Sync Failed', 'Workspace sync encountered errors.', 422, report, rawText);
  }

  return createGovSuccess(
    mode === 'apply' ? 'Workspace sync applied' : 'Workspace sync check completed',
    report,
    200,
    rawText,
  );
};
