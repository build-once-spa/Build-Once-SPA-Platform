import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { spawnSync } from 'node:child_process';
import { createLocalGitChangesetAdapter, resolveDefaultLocalBaseRef } from '#changeset/index.ts';
import { resolveTransitiveSurfaceImpact } from '#pr/impact/transitiveSurfaceImpact.ts';
import { CLI_DEFAULTS } from '#cli/core/cliDefaults.ts';
import { getCsvFlag, getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

interface RegressionExecutionResult {
  readonly command: string;
  readonly ok: boolean;
  readonly exitCode: number;
  readonly output?: string;
}

const runRegressionCommand = (command: string, cwd: string): RegressionExecutionResult => {
  const res = spawnSync('sh', ['-c', command], { cwd, encoding: 'utf8', stdio: STDIO_MODE.PIPE });
  const exitCode = res.status ?? 1;
  const output = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim();
  return {
    command,
    ok: exitCode === 0,
    exitCode,
    ...(output.length > 0 ? { output } : {}),
  };
};

const resolveChangedPaths = async (event: GovernanceCliEvent, rootDir: string): Promise<readonly string[]> => {
  const explicitFiles = getCsvFlag(event.flags, 'files');
  if (explicitFiles) return explicitFiles;

  const baseFlag = getOptionalFlag(event.flags, 'base');
  const headRef = getOptionalFlag(event.flags, 'head') ?? CLI_DEFAULTS.headRef;
  const gitState = baseFlag ? null : resolveDefaultLocalBaseRef(rootDir);
  if (gitState && !gitState.isGitRepo) return [];

  const baseRef = baseFlag ?? gitState?.baseRef ?? CLI_DEFAULTS.baseRef;
  const adapter = createLocalGitChangesetAdapter({ cwd: rootDir, title: '', body: '' });
  const changeset = await adapter.getChangeset({ provider: 'local-git', baseRef, headRef });
  return (changeset.changedFiles ?? []).map((file) => file.path);
};

/** Handles `build-once-gov impact` to report transitive surface impact and optionally run regressions. */
export const handleImpact = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const changedPaths = await resolveChangedPaths(event, rootDir);
  const report = resolveTransitiveSurfaceImpact({
    rootDir,
    changedPaths,
    policy: loaded.config.changesetPolicy.visualEvidence,
  });

  const affectedSurfaces = report.affectedSurfaces.map((surface) => ({
    id: surface.id,
    ...(surface.label === undefined ? {} : { label: surface.label }),
    ...(surface.route === undefined ? {} : { route: surface.route }),
    ...(surface.endpoint === undefined ? {} : { endpoint: surface.endpoint }),
    regressionSuites: [...(surface.regressionSuites ?? [])],
  }));

  const runRegressions = Boolean(event.flags['run-regressions']);
  const regressionResults: RegressionExecutionResult[] = [];
  if (runRegressions) {
    for (const cmd of new Set(affectedSurfaces.flatMap((s) => s.regressionSuites))) {
      regressionResults.push(runRegressionCommand(cmd, rootDir));
    }
  }

  const data = {
    directlyChangedPackages: report.directlyChangedPackages,
    transitivelyImpactedPackages: report.transitivelyImpactedPackages,
    affectedSurfaces,
    visualEvidenceRequired: report.visualEvidenceRequired,
    ...(runRegressions ? { regressionResults } : {}),
  };

  const failed = regressionResults.filter((r) => !r.ok);
  if (failed.length > 0) {
    return createGovFailure(
      'Impact Regressions Failed',
      `${failed.length} surface regression suite(s) failed: ${failed.map((f) => f.command).join(', ')}`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      data,
    );
  }

  return createGovSuccess('Workspace surface impact resolved', data, HTTP_STATUS.OK);
};
