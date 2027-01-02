import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { mergeInvariantsV262Config } from '#config/merge/mergeLintPolicies.ts';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { runCoverageGate } from '#coverage-gate/coverageGate.ts';
import { runCoverageGateAsync } from '#coverage-gate/pooledCoverageGate.ts';
import { evaluatePolyglotCoverageGate } from '#polyglot/ingest/coverageLoader.ts';
import { checkWorkflowAndRulesetParity } from '#scaffolds/parity/workflowAndRulesetParity.ts';
import { checkRepoScaffolds, planRepoScaffolds } from '#scaffolds/repoSync.ts';
import { formatCompactCoverage, formatCompactLint, formatCompactQuality } from '../core/compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const resolveLintMode = <M extends string>(
  baseMode: M,
  offMode: M,
  warnMode: M,
  enforceMode: M,
  primaryFlag: string | boolean | undefined,
  allFlag: string | boolean | undefined,
): M => {
  const effective = primaryFlag ?? allFlag;
  if (effective === offMode) return offMode;
  if (effective === warnMode || effective === 'audit' || effective === 'warn') return warnMode;
  if (effective === enforceMode || (effective === true && baseMode === offMode)) return enforceMode;
  return baseMode;
};

/** Handles `build-once-gov lint` against RFC-001 structural and hygiene rules. */
export const handleLint = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const cfg = loaded.config.lint;
  const allFlag = event.flags['strict-all'];

  const report = await event.services.runRfcLint({
    rootDir, noFrameworks: Boolean(event.flags['no-frameworks']),
    skipDirs: cfg.skipDirs, allowedCastFiles: cfg.allowedCastFiles, forbiddenImports: cfg.forbiddenImports,
    boundaryDirs: cfg.boundaryDirs, readability: cfg.readability, emptyDirs: cfg.emptyDirs, siblingPaths: cfg.siblingPaths,
    strictHygiene: { ...cfg.strictHygiene, mode: resolveLintMode(cfg.strictHygiene.mode, 'off', 'audit', 'enforce', event.flags['strict-hygiene'], allFlag) },
    functions: { ...cfg.functions, mode: resolveLintMode(cfg.functions.mode, 'off', 'audit', 'enforce', event.flags['strict-functions'], allFlag) },
    placement: { ...cfg.placement, mode: resolveLintMode(cfg.placement.mode, 'off', 'warn', 'enforce', event.flags['strict-placement'], allFlag) },
    structure: { ...cfg.structure, mode: resolveLintMode(cfg.structure.mode, 'off', 'audit', 'enforce', event.flags['strict-structure'], allFlag) },
    invariants: mergeInvariantsV262Config(cfg.invariants, {
      mode: resolveLintMode(cfg.invariants.mode, 'off', 'warn', 'error', event.flags['strict-invariants'], allFlag),
    }),
    zeroDepSharedContracts: { ...cfg.zeroDepSharedContracts, mode: resolveLintMode(cfg.zeroDepSharedContracts.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    atomicHydrationAndRouteCommit: { ...cfg.atomicHydrationAndRouteCommit, mode: resolveLintMode(cfg.atomicHydrationAndRouteCommit.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    totalCoupledRegistries: { ...cfg.totalCoupledRegistries, mode: resolveLintMode(cfg.totalCoupledRegistries.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    closedWorldEnums: { ...cfg.closedWorldEnums, mode: resolveLintMode(cfg.closedWorldEnums.mode, 'off', 'warn', 'error', undefined, allFlag) },
    prodBundlePurity: { ...cfg.prodBundlePurity, mode: resolveLintMode(cfg.prodBundlePurity.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    uxFloor: { ...cfg.uxFloor, mode: resolveLintMode(cfg.uxFloor.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    portKernel: { ...cfg.portKernel, mode: resolveLintMode(cfg.portKernel.mode, 'off', 'warn', 'enforce', undefined, allFlag) },
    inlineUiCopy: { ...cfg.inlineUiCopy, mode: resolveLintMode(cfg.inlineUiCopy.mode, 'off', 'warn', 'error', undefined, allFlag) },
    configDefaults: { ...cfg.configDefaults, mode: resolveLintMode(cfg.configDefaults.mode, 'off', 'warn', 'error', undefined, allFlag) },
    regexDiscipline: {
      ...cfg.regexDiscipline,
      statefulMode: resolveLintMode(cfg.regexDiscipline.statefulMode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag),
      repeatedMode: resolveLintMode(cfg.regexDiscipline.repeatedMode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag),
    },
  });

  const rawText = event.flags['compact'] ? formatCompactLint(report) : undefined;
  return report.ok
    ? createGovSuccess('RFC-001 lint passed', report, HTTP_STATUS.OK, rawText)
    : createGovFailure('RFC-001 Lint Failed', `RFC-001 lint found ${report.violations.length} violation(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
};

/** Handles `build-once-gov coverage-gate` against configured test coverage floors. */
export const handleCoverageGate = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const cwd = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(cwd, getOptionalFlag(event.flags, 'config'));
  const cfg = loaded.config.coverage;

  const polyglotRaw = getCsvFlag(event.flags, 'coverage') ?? (cfg.polyglot.length > 0 ? cfg.polyglot : undefined);
  const minLines = getOptionalNumberFlag(event.flags, 'min-lines') ?? cfg.minLines;
  const minBranches = getOptionalNumberFlag(event.flags, 'min-branches') ?? cfg.minBranches;
  const minFuncs = getOptionalNumberFlag(event.flags, 'min-funcs') ?? cfg.minFuncs;

  if (polyglotRaw && polyglotRaw.length > 0) {
    try {
      const report = evaluatePolyglotCoverageGate(cwd, polyglotRaw, { lines: minLines, branches: minBranches, functions: minFuncs });
      const rawText = event.flags['compact'] ? formatCompactCoverage(report) : undefined;
      return report.ok ? createGovSuccess('Coverage gate passed', report, HTTP_STATUS.OK, rawText) : createGovFailure('Coverage Gate Failed', `Coverage gate failed: ${report.failures.join('; ')}`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
    } catch (err) {
      return createGovFailure('Coverage Report Error', err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST);
    }
  }

  const testFiles = getCsvFlag(event.flags, 'tests') ?? [...cfg.tests];
  if (testFiles.length === 0) {
    return createGovFailure('Missing Required Flag', 'Missing required flag "--tests" or "--coverage" (or configure coverage.tests in build-once-spa.config.ts).', HTTP_STATUS.BAD_REQUEST);
  }

  const structureCfg = loaded.config.lint.structure;
  const gateOptions = {
    cwd, testFiles, isolatedTests: cfg.isolatedTests, minLines, minBranches, minFuncs,
    includes: getCsvFlag(event.flags, 'include') ?? cfg.includes, excludes: getCsvFlag(event.flags, 'exclude') ?? cfg.excludes,
    auditScope: Boolean(event.flags['audit-scope']) || structureCfg.coverageScopeAudit,
    sourceRoots: structureCfg.sourceRoots, documentedExclusions: structureCfg.coverageDocumentedExclusions,
  };

  const report = event.services.runCoverageGate === runCoverageGate ? await runCoverageGateAsync(gateOptions) : event.services.runCoverageGate(gateOptions);
  const rawText = event.flags['compact'] ? formatCompactCoverage(report) : undefined;
  return report.ok
    ? createGovSuccess('Coverage gate passed', report, HTTP_STATUS.OK, rawText)
    : createGovFailure('Coverage Gate Failed', `Coverage gate failed: ${report.failures.join('; ')}`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
};

/** Handles `build-once-gov check-quality` for repo quality contracts and scaffold drift. */
export const handleCheckQuality = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const result = await event.services.checkRepoQualityContract(rootDir, {
    templatePaths: loaded.config.prPolicy.templatePaths,
    requiredTemplateSections: loaded.config.prPolicy.requiredTemplateSections,
  });

  const scaffoldReport =
    planRepoScaffolds(loaded.config).length > 0
      ? checkRepoScaffolds(rootDir, loaded.config)
      : { ok: true, checked: 0, drift: [] };
  const parityReport = checkWorkflowAndRulesetParity(rootDir);

  const ok = result.ok && scaffoldReport.ok && parityReport.ok;
  const rawText = event.flags['compact']
    ? ok
      ? formatCompactQuality(result)
      : [
          result.ok ? '' : formatCompactQuality(result),
          scaffoldReport.ok ? '' : `FAIL repo scaffolds: ${scaffoldReport.drift.map((d) => `${d.status} ${d.path}`).join(', ')}`,
          parityReport.ok
            ? ''
            : `FAIL workflow/ruleset parity: ${parityReport.findings.filter((f) => f.severity === 'error').map((f) => `[${f.code}] ${f.file}: ${f.message}`).join('; ')}`,
        ].filter(Boolean).join('\n')
    : undefined;

  if (!ok) {
    return createGovFailure(
      'Quality Contract Failed',
      'Repository quality contract validation failed.',
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      { ...result, ok, scaffoldDrift: scaffoldReport.drift, parityFindings: parityReport.findings },
      rawText,
    );
  }

  return createGovSuccess('Quality contract verified', { ...result, parityFindings: parityReport.findings }, HTTP_STATUS.OK, rawText);
};
