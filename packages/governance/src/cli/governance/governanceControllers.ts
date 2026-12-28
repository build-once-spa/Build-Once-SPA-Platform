import type { StrictHygieneMode } from '#config/types/lintPolicy.ts';
import { checkRepoScaffolds, planRepoScaffolds } from '#scaffolds/repoSync.ts';
import { formatCompactCoverage, formatCompactLint, formatCompactQuality } from '../core/compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

function resolveLintModeOverride<T extends { readonly mode: StrictHygieneMode }>(
  base: T,
  primaryFlag: string | boolean | undefined,
  allFlag: string | boolean | undefined,
): T {
  const effective = primaryFlag ?? allFlag;
  if (effective === 'audit' || effective === 'enforce' || effective === 'off') {
    return { ...base, mode: effective };
  }
  if (effective === true && base.mode === 'off') {
    return { ...base, mode: 'enforce' };
  }

  return base;
}

/** Handles `build-once-gov lint` against RFC-001 structural and hygiene rules. */
export async function handleLint(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const cfg = loaded.config.lint;
  const allFlag = event.flags['strict-all'];

  const report = await event.services.runRfcLint({
    rootDir,
    noFrameworks: Boolean(event.flags['no-frameworks']),
    skipDirs: cfg.skipDirs,
    allowedCastFiles: cfg.allowedCastFiles,
    forbiddenImports: cfg.forbiddenImports,
    boundaryDirs: cfg.boundaryDirs,
    readability: cfg.readability,
    emptyDirs: cfg.emptyDirs,
    siblingPaths: cfg.siblingPaths,
    strictHygiene: resolveLintModeOverride(cfg.strictHygiene, event.flags['strict-hygiene'], allFlag),
    functions: resolveLintModeOverride(cfg.functions, event.flags['strict-functions'], allFlag),
    structure: resolveLintModeOverride(cfg.structure, event.flags['strict-structure'], allFlag),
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

/** Handles `build-once-gov coverage-gate` against configured test coverage floors. */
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

  const structureCfg = loaded.config.lint.structure;
  const report = event.services.runCoverageGate({
    cwd,
    testFiles,
    minLines: getOptionalNumberFlag(event.flags, 'min-lines') ?? cfg.minLines,
    minBranches: getOptionalNumberFlag(event.flags, 'min-branches') ?? cfg.minBranches,
    minFuncs: getOptionalNumberFlag(event.flags, 'min-funcs') ?? cfg.minFuncs,
    includes: getCsvFlag(event.flags, 'include') ?? cfg.includes,
    excludes: getCsvFlag(event.flags, 'exclude') ?? cfg.excludes,
    auditScope: Boolean(event.flags['audit-scope']) || structureCfg.coverageScopeAudit,
    sourceRoots: structureCfg.sourceRoots,
    documentedExclusions: structureCfg.coverageDocumentedExclusions,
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

/** Handles `build-once-gov check-quality` for repo quality contracts and scaffold drift. */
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

  const scaffoldReport =
    planRepoScaffolds(loaded.config).length > 0
      ? checkRepoScaffolds(rootDir, loaded.config)
      : { ok: true, checked: 0, drift: [] };

  const ok = result.ok && scaffoldReport.ok;
  const rawText = event.flags['compact']
    ? ok
      ? formatCompactQuality(result)
      : [
          result.ok ? '' : formatCompactQuality(result),
          scaffoldReport.ok ? '' : `FAIL repo scaffolds: ${scaffoldReport.drift.map((d) => `${d.status} ${d.path}`).join(', ')}`,
        ].filter(Boolean).join('\n')
    : undefined;

  if (!ok) {
    return createGovFailure(
      'Quality Contract Failed',
      'Repository quality contract validation failed.',
      422,
      { ...result, ok, scaffoldDrift: scaffoldReport.drift },
      rawText,
    );
  }

  return createGovSuccess('Quality contract verified', result, 200, rawText);
}
