import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { DependencyDepthMode, LintDependencyDepthConfig } from '#config/types/dependencyDepthPolicy.ts';
import { analyzeWorkspaceDependencyDepth } from '#lint/dependencyDepthCheck.ts';
import { formatDependencyDepthMarkdown, formatDependencyDepthTable } from '#lint/dependencyDepth/dependencyDepthFormat.ts';
import { checkWorkspaceSubpathExports } from '#lint/workspaceExports/workspaceSubpathExportsCheck.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const parseNonNegativeInt = (raw: string | undefined, flagName: string): number | string | undefined => {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return `--${flagName} must be a non-negative integer.`;
  return n;
};

const parseMode = (raw: string | undefined): { readonly mode?: DependencyDepthMode; readonly error?: string } => {
  if (raw === undefined) return {};
  if (raw === INVARIANT_RATCHET_MODE.OFF || raw === INVARIANT_RATCHET_MODE.WARN || raw === INVARIANT_RATCHET_MODE.ERROR) return { mode: raw };
  return { error: '--mode must be one of: off, warn, error.' };
};

/** Handles `build-once-gov check-deps` workspace dependency-depth analysis and gate checks (`#447`). */
export const handleCheckDeps = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG),
  );
  const base = loaded.config.lint.structure.dependencyDepth;

  const parsedMode = parseMode(getOptionalFlag(event.flags, 'mode'));
  if (parsedMode.error) {
    return { ...createGovFailure('Usage Error', parsedMode.error, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };
  }

  const warnOrErr = parseNonNegativeInt(getOptionalFlag(event.flags, 'warn-depth'), 'warn-depth');
  if (typeof warnOrErr === 'string') {
    return { ...createGovFailure('Usage Error', warnOrErr, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };
  }

  const maxOrErr = parseNonNegativeInt(getOptionalFlag(event.flags, 'max-depth'), 'max-depth');
  if (typeof maxOrErr === 'string') {
    return { ...createGovFailure('Usage Error', maxOrErr, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };
  }

  const packagesDir = getOptionalFlag(event.flags, 'packages-dir') ?? base.packagesDir;
  const scope = getOptionalFlag(event.flags, 'scope') ?? base.scope;
  const excludePackages = getCsvFlag(event.flags, GOV_CLI_FLAG.EXCLUDE) ?? base.excludePackages;
  const policy: LintDependencyDepthConfig = {
    mode: parsedMode.mode ?? base.mode,
    packagesDir,
    ...(scope !== undefined ? { scope } : {}),
    warnDepth: warnOrErr ?? base.warnDepth,
    maxDepth: maxOrErr ?? base.maxDepth,
    excludePackages,
  };

  const analyzer = event.services.analyzeWorkspaceDependencyDepth ?? analyzeWorkspaceDependencyDepth;
  const baseReport = analyzer(rootDir, policy);

  const subpathViolations = policy.mode === INVARIANT_RATCHET_MODE.OFF
    ? []
    : checkWorkspaceSubpathExports((await import('typescript')).default, rootDir, {
      skipDirs: new Set(loaded.config.lint.skipDirs),
    }).violations;

  const report = subpathViolations.length === 0
    ? baseReport
    : {
      ...baseReport,
      warnings: policy.mode === INVARIANT_RATCHET_MODE.WARN ? [...baseReport.warnings, ...subpathViolations] : baseReport.warnings,
      violations: policy.mode === INVARIANT_RATCHET_MODE.ERROR ? [...baseReport.violations, ...subpathViolations] : baseReport.violations,
    };

  const useJson = Boolean(event.flags['json']);
  const useMarkdown = Boolean(event.flags['markdown']);
  const rawText = useJson
    ? undefined
    : useMarkdown
      ? formatDependencyDepthMarkdown(report)
      : formatDependencyDepthTable(report);

  if (report.violations.length > 0) {
    return {
      ...createGovFailure(
        'Dependency Depth Gate Failed',
        `Dependency-depth check found ${report.violations.length} violation(s).`,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      ),
      exitCode: 1,
    };
  }

  return createGovSuccess('Workspace dependency-depth check passed', report, HTTP_STATUS.OK, rawText);
};
