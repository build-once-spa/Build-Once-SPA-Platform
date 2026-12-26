import {
  formatCompactCoverage,
  formatCompactLint,
  formatCompactQuality,
} from './compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

export { handleRfcScore } from './rfcScoreController.ts';

export async function handleLint(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const cfg = loaded.config.lint;

  const report = await event.services.runRfcLint({
    rootDir,
    noFrameworks: Boolean(event.flags['no-frameworks']),
    skipDirs: cfg.skipDirs,
    allowedCastFiles: cfg.allowedCastFiles,
    forbiddenImports: cfg.forbiddenImports,
    boundaryDirs: cfg.boundaryDirs,
    readability: cfg.readability,
    siblingPaths: cfg.siblingPaths,
  });

  const rawText = event.flags['compact'] ? formatCompactLint(report) : undefined;
  if (!report.ok) {
    return createGovFailure(
      'RFC-001 Lint Failed',
      `RFC-001 lint found ${report.violations.length} violation(s).`,
      422,
      report,
      rawText,
    );
  }

  return createGovSuccess('RFC-001 lint passed', report, 200, rawText);
}

export async function handleCoverageGate(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const cwd = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    cwd,
    getOptionalFlag(event.flags, 'config'),
  );
  const cfg = loaded.config.coverage;
  const testFiles = getCsvFlag(event.flags, 'tests') ?? [...cfg.tests];

  if (testFiles.length === 0) {
    return createGovFailure(
      'Missing Required Flag',
      'Missing required flag "--tests" (or configure coverage.tests in build-once-spa.config.ts).',
      400,
    );
  }

  const report = event.services.runCoverageGate({
    cwd,
    testFiles,
    minLines: getOptionalNumberFlag(event.flags, 'min-lines') ?? cfg.minLines,
    minBranches: getOptionalNumberFlag(event.flags, 'min-branches') ?? cfg.minBranches,
    minFuncs: getOptionalNumberFlag(event.flags, 'min-funcs') ?? cfg.minFuncs,
    includes: getCsvFlag(event.flags, 'include') ?? cfg.includes,
    excludes: getCsvFlag(event.flags, 'exclude') ?? cfg.excludes,
  });

  const rawText = event.flags['compact'] ? formatCompactCoverage(report) : undefined;
  if (!report.ok) {
    return createGovFailure(
      'Coverage Gate Failed',
      `Coverage gate failed: ${report.failures.join('; ')}`,
      422,
      report,
      rawText,
    );
  }

  return createGovSuccess('Coverage gate passed', report, 200, rawText);
}

export async function handleCheckQuality(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const result = await event.services.checkRepoQualityContract(rootDir, {
    templatePaths: loaded.config.prPolicy.templatePaths,
    requiredTemplateSections: loaded.config.prPolicy.requiredTemplateSections,
  });

  const rawText = event.flags['compact'] ? formatCompactQuality(result) : undefined;
  if (!result.ok) {
    return createGovFailure(
      'Quality Contract Failed',
      'Repository quality contract validation failed.',
      422,
      result,
      rawText,
    );
  }

  return createGovSuccess('Quality contract verified', result, 200, rawText);
}
