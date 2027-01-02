import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { runInitQuickstart, type InitQuickstartResult } from '#initQuickstart.ts';
import { getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

const formatInitSummary = (result: InitQuickstartResult): string => {
  const { profile } = result;
  const statusLine = result.skipped
    ? `Skipped: existing config found at ${result.configPath} (pass --force to overwrite).`
    : result.dryRun
      ? `Dry run: would write ${result.configPath}`
      : `Created ${result.configPath}`;

  const layoutParts = [
    profile.packageName ? `package=${profile.packageName}` : 'package=unscoped',
    `tsconfig=${profile.hasTsConfig ? 'yes' : 'no'}`,
    `workspaces=${profile.packagesDir ?? (profile.hasWorkspaces ? 'yes' : 'none')}`,
    `roots=${profile.sourceRoots.length > 0 ? profile.sourceRoots.join(',') : 'root'}`,
  ];

  const ratchetLine = result.ratchetSnapshotPath && result.ratchetSnapshot
    ? `Ratchet baseline: ${result.dryRun ? 'would write ' : ''}${result.ratchetSnapshotPath} (cycles=${result.ratchetSnapshot.cycles.length}, oversized=${result.ratchetSnapshot.oversizedFiles.length}, suppressions=${result.ratchetSnapshot.typeSuppressions.length})`
    : null;

  return [
    statusLine,
    `Detected: ${layoutParts.join(' | ')}`,
    ...(ratchetLine ? [ratchetLine] : []),
    '',
    result.brownfield ? 'Next (Week-1 brownfield):' : 'Next (<60s):',
    ...result.nextCommands.map((cmd) => `  ${cmd}`),
  ].join('\n');
};

/** Handles `build-once-gov init` for zero-assumption external repository quickstart. */
export const handleInit = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const force = Boolean(event.flags['force']);
  const dryRun = Boolean(event.flags['dry-run']);
  const brownfield = Boolean(event.flags['brownfield']);
  const useJson = Boolean(event.flags['json']);

  try {
    const result = runInitQuickstart({
      rootDir,
      force,
      dryRun,
      brownfield,
    });
    const rawText = useJson ? undefined : formatInitSummary(result);
    return createGovSuccess('Governance quickstart initialized', result, HTTP_STATUS.OK, rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return createGovFailure('Init Failed', message, HTTP_STATUS.BAD_REQUEST);
  }
};
