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
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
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
  if (effective === warnMode || effective === RULE_MODE.AUDIT || effective === RULE_MODE.WARN) return warnMode;
  if (effective === enforceMode || (effective === true && baseMode === offMode)) return enforceMode;
  return baseMode;
};

/** Handles `build-once-gov lint` against RFC-001 structural and hygiene rules. */
export const handleLint = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const cfg = loaded.config.lint;
  const allFlag = event.flags[GOV_CLI_FLAG.STRICT_ALL];

  const report = await event.services.runRfcLint({
    rootDir, noFrameworks: Boolean(event.flags[GOV_CLI_FLAG.NO_FRAMEWORKS]),
    skipDirs: cfg.skipDirs, allowedCastFiles: cfg.allowedCastFiles, forbiddenImports: cfg.forbiddenImports,
    boundaryDirs: cfg.boundaryDirs, readability: cfg.readability, emptyDirs: cfg.emptyDirs, siblingPaths: cfg.siblingPaths,
    strictHygiene: { ...cfg.strictHygiene, mode: resolveLintMode(cfg.strictHygiene.mode, RULE_MODE.OFF, RULE_MODE.AUDIT, RULE_MODE.ENFORCE, event.flags[GOV_CLI_FLAG.STRICT_HYGIENE], allFlag) },
    functions: { ...cfg.functions, mode: resolveLintMode(cfg.functions.mode, RULE_MODE.OFF, RULE_MODE.AUDIT, RULE_MODE.ENFORCE, event.flags[GOV_CLI_FLAG.STRICT_FUNCTIONS], allFlag) },
    placement: { ...cfg.placement, mode: resolveLintMode(cfg.placement.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, event.flags[GOV_CLI_FLAG.STRICT_PLACEMENT], allFlag) },
    structure: { ...cfg.structure, mode: resolveLintMode(cfg.structure.mode, RULE_MODE.OFF, RULE_MODE.AUDIT, RULE_MODE.ENFORCE, event.flags[GOV_CLI_FLAG.STRICT_STRUCTURE], allFlag) },
    invariants: mergeInvariantsV262Config(cfg.invariants, {
      mode: resolveLintMode(cfg.invariants.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, event.flags[GOV_CLI_FLAG.STRICT_INVARIANTS], allFlag),
    }),
    zeroDepSharedContracts: { ...cfg.zeroDepSharedContracts, mode: resolveLintMode(cfg.zeroDepSharedContracts.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    atomicHydrationAndRouteCommit: { ...cfg.atomicHydrationAndRouteCommit, mode: resolveLintMode(cfg.atomicHydrationAndRouteCommit.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    totalCoupledRegistries: { ...cfg.totalCoupledRegistries, mode: resolveLintMode(cfg.totalCoupledRegistries.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    closedWorldEnums: { ...cfg.closedWorldEnums, mode: resolveLintMode(cfg.closedWorldEnums.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag) },
    prodBundlePurity: { ...cfg.prodBundlePurity, mode: resolveLintMode(cfg.prodBundlePurity.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    uxFloor: { ...cfg.uxFloor, mode: resolveLintMode(cfg.uxFloor.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    portKernel: { ...cfg.portKernel, mode: resolveLintMode(cfg.portKernel.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ENFORCE, undefined, allFlag) },
    inlineUiCopy: { ...cfg.inlineUiCopy, mode: resolveLintMode(cfg.inlineUiCopy.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag) },
    configDefaults: { ...cfg.configDefaults, mode: resolveLintMode(cfg.configDefaults.mode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag) },
    regexDiscipline: {
      ...cfg.regexDiscipline,
      statefulMode: resolveLintMode(cfg.regexDiscipline.statefulMode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag),
      repeatedMode: resolveLintMode(cfg.regexDiscipline.repeatedMode, RULE_MODE.OFF, RULE_MODE.WARN, RULE_MODE.ERROR, undefined, allFlag),
    },
  });

  const rawText = event.flags[GOV_CLI_FLAG.COMPACT] ? formatCompactLint(report) : undefined;
  return report.ok
    ? createGovSuccess('RFC-001 lint passed', report, HTTP_STATUS.OK, rawText)
    : createGovFailure('RFC-001 Lint Failed', `RFC-001 lint found ${report.violations.length} violation(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
};

/** Handles `build-once-gov coverage-gate` against configured test coverage floors. */
export const handleCoverageGate = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const cwd = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(cwd, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const cfg = loaded.config.coverage;

  const polyglotRaw = getCsvFlag(event.flags, GOV_CLI_FLAG.COVERAGE) ?? (cfg.polyglot.length > 0 ? cfg.polyglot : undefined);
  const minLines = getOptionalNumberFlag(event.flags, GOV_CLI_FLAG.MIN_LINES) ?? cfg.minLines;
  const minBranches = getOptionalNumberFlag(event.flags, GOV_CLI_FLAG.MIN_BRANCHES) ?? cfg.minBranches;
  const minFuncs = getOptionalNumberFlag(event.flags, GOV_CLI_FLAG.MIN_FUNCS) ?? cfg.minFuncs;

  if (polyglotRaw && polyglotRaw.length > 0) {
    try {
      const report = evaluatePolyglotCoverageGate(cwd, polyglotRaw, {
        lines: minLines,
        branches: minBranches,
        functions: minFuncs,
      });
      const rawText = event.flags[GOV_CLI_FLAG.COMPACT] ? formatCompactCoverage(report) : undefined;
      return report.ok ? createGovSuccess('Coverage gate passed', report, HTTP_STATUS.OK, rawText) : createGovFailure('Coverage Gate Failed', `Coverage gate failed: ${report.failures.join('; ')}`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
    } catch (err) {
      return createGovFailure('Coverage Report Error', err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST);
    }
  }

  const testFiles = getCsvFlag(event.flags, GOV_CLI_FLAG.TESTS) ?? [...cfg.tests];
  if (testFiles.length === 0) {
    return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'Missing required flag "--tests" or "--coverage" (or configure coverage.tests in build-once-spa.config.ts).', HTTP_STATUS.BAD_REQUEST);
  }

  const structureCfg = loaded.config.lint.structure;
  const gateOptions = {
    cwd, testFiles, isolatedTests: cfg.isolatedTests, minLines, minBranches, minFuncs,
    includes: getCsvFlag(event.flags, GOV_CLI_FLAG.INCLUDE) ?? cfg.includes, excludes: getCsvFlag(event.flags, GOV_CLI_FLAG.EXCLUDE) ?? cfg.excludes,
    auditScope: Boolean(event.flags[GOV_CLI_FLAG.AUDIT_SCOPE]) || structureCfg.coverageScopeAudit,
    sourceRoots: structureCfg.sourceRoots, documentedExclusions: structureCfg.coverageDocumentedExclusions,
  };

  const report = event.services.runCoverageGate === runCoverageGate ? await runCoverageGateAsync(gateOptions) : event.services.runCoverageGate(gateOptions);
  const rawText = event.flags[GOV_CLI_FLAG.COMPACT] ? formatCompactCoverage(report) : undefined;
  return report.ok
    ? createGovSuccess('Coverage gate passed', report, HTTP_STATUS.OK, rawText)
    : createGovFailure('Coverage Gate Failed', `Coverage gate failed: ${report.failures.join('; ')}`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
};

/** Handles `build-once-gov check-quality` for repo quality contracts and scaffold drift. */
export const handleCheckQuality = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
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
  const rawText = event.flags[GOV_CLI_FLAG.COMPACT]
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

  return ok
    ? createGovSuccess('Quality contract verified', { ...result, parityFindings: parityReport.findings }, HTTP_STATUS.OK, rawText)
    : createGovFailure(
      'Quality Contract Failed',
      'Repository quality contract validation failed.',
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      {
        ...result,
        ok,
        scaffoldDrift: scaffoldReport.drift,
        parityFindings: parityReport.findings,
      },
      rawText,
    );
};
