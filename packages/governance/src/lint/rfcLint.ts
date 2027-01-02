import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EMPTY_DIRS_CONFIG, DEFAULT_INVARIANTS_V262_CONFIG, DEFAULT_LINT_CONFIG,
  DEFAULT_PROD_BUNDLE_PURITY_CONFIG, DEFAULT_SIBLING_PATHS_CONFIG, DEFAULT_UX_FLOOR_CONFIG,
  DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG,
  DEFAULT_ATOMIC_HYDRATION_CONFIG, DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG, DEFAULT_CLOSED_WORLD_ENUMS_CONFIG, DEFAULT_PORT_KERNEL_CONFIG, DEFAULT_ORPHAN_DEFERRED_CONFIG, DEFAULT_INLINE_UI_COPY_CONFIG, DEFAULT_CONFIG_DEFAULTS_CONFIG, DEFAULT_REGEX_DISCIPLINE_CONFIG,
} from '../config/defaults/lintDefaults.ts';
import { RULE_MODE } from '../config/ruleModeEnums.ts';
import type { LintBoundaryDirsConfig, ReadabilityConfig } from '../config/types/governance.ts'; import type { ResolvedLintInvariantsV262Config } from './v262/types.ts'; import type { ResolvedLintStrictClosedParamsConfig } from './strictClosedParams/types.ts'; import type { ResolvedLintZeroDepSharedContractsConfig } from './zeroDepContracts/types.ts';
import type { ResolvedLintAtomicHydrationConfig } from './atomicHydration/types.ts'; import type { ResolvedLintTotalCoupledRegistriesConfig } from './totalCoupledRegistries/types.ts'; import type { ResolvedLintClosedWorldEnumsConfig } from './closedWorldEnums/types.ts';
import type { ResolvedLintProdBundlePurityConfig } from './prodBundlePurity/types.ts'; import type { ResolvedLintUxFloorConfig } from './uxFloor/types.ts'; import type { ResolvedLintPortKernelConfig } from './portKernel/types.ts';
import type {
  ResolvedLintEmptyDirsConfig, ResolvedLintFunctionsConfig, ResolvedLintPlacementConfig,
  ResolvedLintSiblingPathsConfig, ResolvedLintStrictHygieneConfig,
} from '../config/types/lintPolicy.ts';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { resolveDirectoryLandingReadmesMode } from './v250/directoryLandingReadmeCheck.ts'; import { checkWorkspaceDependencyDepth } from './dependencyDepthCheck.ts'; import { runEncapsulationChecks } from './encapsulation/encapsulationRunner.ts'; import { resolveNewlyAddedTsFiles } from './encapsulation/newFilesResolver.ts';
import { runGranularImportsChecks } from './granularImports/granularImportsRunner.ts'; import { runPlacementChecks } from './placement/placementRunner.ts'; import { checkEmptyDirectories } from './emptyDirCheck.ts'; import { lintSingleFile, type ResolvedLintRules } from './lintFileScanner.ts'; import { collectTsFiles } from './lintPathUtils.ts';
import { checkSiblingRepoPaths } from './siblingPathCheck.ts'; import { checkRepoStructure } from './structureCheck.ts';
import { checkWorkspaceDepAndDirHygiene } from './v262/workspaceHygieneCheck.ts'; import { checkWorkflowHygieneWarnings } from './workflowHygieneCheck.ts';
import { checkZeroDepSharedContracts } from './zeroDepContracts/zeroDepSharedContractsCheck.ts';
import { checkAtomicHydrationAndRouteCommit } from './atomicHydration/atomicHydrationCheck.ts'; import { checkTotalCoupledRegistries } from './totalCoupledRegistries/totalCoupledRegistriesCheck.ts'; import { checkClosedWorldEnums } from './closedWorldEnums/closedWorldEnumsCheck.ts';
import { checkProdBundlePurity } from './prodBundlePurity/prodBundlePurityCheck.ts'; import { checkUxFloorStatic } from './uxFloor/uxFloorCheck.ts'; import { checkPortKernel } from './portKernel/portKernelCheck.ts';
import { ORPHAN_DEFERRED_MODE } from '#config/defaults/orphanDeferredDefaults.ts'; import { checkOrphanDeferredModules } from './orphanDeferred/orphanDeferredCheck.ts'; import type { ResolvedLintOrphanDeferredConfig } from './orphanDeferred/types.ts';
import { checkInlineUiCopy } from './uiCopy/inlineUiCopyCheck.ts'; import type { ResolvedLintInlineUiCopyConfig } from './uiCopy/types.ts'; import { checkRepeatedConfigDefaults } from './configDefaults/configDefaultsCheck.ts'; import type { ResolvedLintConfigDefaultsConfig } from './configDefaults/types.ts'; import { checkRegexDiscipline } from './regexDiscipline/regexDisciplineCheck.ts'; import type { ResolvedLintRegexDisciplineConfig } from './regexDiscipline/types.ts';
import { checkEscapeHatchConfig } from './escapeHatch/escapeHatchLintCheck.ts'; import { applyWaiversToLintViolations } from '#waivers/waiverLintBridge.ts'; import type { WaiverTelemetry } from '#waivers/types.ts'; import { collectLintRemediationHints, type LintRemediationHint } from './lintExamplesHints.ts';
/** Input configuration for running the parameterized RFC-001 TypeScript AST linter. */
export interface RfcLintOptions {
  readonly rootDir: string; readonly noFrameworks?: boolean; readonly skipDirs?: readonly string[];
  readonly allowedCastFiles?: readonly string[]; readonly forbiddenImports?: readonly string[];
  readonly boundaryDirs?: LintBoundaryDirsConfig; readonly readability?: ReadabilityConfig;
  readonly emptyDirs?: ResolvedLintEmptyDirsConfig; readonly siblingPaths?: ResolvedLintSiblingPathsConfig;
  readonly strictHygiene?: ResolvedLintStrictHygieneConfig; readonly functions?: ResolvedLintFunctionsConfig;
  readonly placement?: ResolvedLintPlacementConfig; readonly structure?: ResolvedLintStructureConfig;
  readonly invariants?: ResolvedLintInvariantsV262Config; readonly strictClosedParams?: ResolvedLintStrictClosedParamsConfig; readonly zeroDepSharedContracts?: ResolvedLintZeroDepSharedContractsConfig;
  readonly atomicHydrationAndRouteCommit?: ResolvedLintAtomicHydrationConfig; readonly totalCoupledRegistries?: ResolvedLintTotalCoupledRegistriesConfig; readonly closedWorldEnums?: ResolvedLintClosedWorldEnumsConfig;
  readonly prodBundlePurity?: ResolvedLintProdBundlePurityConfig; readonly uxFloor?: ResolvedLintUxFloorConfig; readonly portKernel?: ResolvedLintPortKernelConfig; readonly orphanDeferred?: ResolvedLintOrphanDeferredConfig; readonly inlineUiCopy?: ResolvedLintInlineUiCopyConfig; readonly configDefaults?: ResolvedLintConfigDefaultsConfig; readonly regexDiscipline?: ResolvedLintRegexDisciplineConfig;
  readonly waiversPath?: string; readonly waiverNow?: Date; readonly skipWaivers?: boolean;
}

/** Structured RFC-001 AST lint summary emitted by the CLI and programmatic API. */
export interface RfcLintReport { readonly ok: boolean; readonly filesScanned: number; readonly violations: readonly string[]; readonly warnings?: readonly string[]; readonly waiverTelemetry?: WaiverTelemetry; readonly remediationHints?: readonly LintRemediationHint[]; }

const resolveNewFnFiles = (rootDir: string, files: readonly string[], fnCfg?: ResolvedLintFunctionsConfig) =>
  fnCfg && fnCfg.mode !== RULE_MODE.OFF && fnCfg.newFilesStrictness !== undefined
    ? new Set(fnCfg.newFiles !== undefined ? fnCfg.newFiles.map((f) => path.resolve(rootDir, f)) : resolveNewlyAddedTsFiles(rootDir, fnCfg.baseRef ?? 'origin/main', files))
    : undefined;

/** Runs the parameterized zero-escape-hatch RFC-001 TypeScript AST linter. */
export const runRfcLint = async (options: RfcLintOptions): Promise<RfcLintReport> => {
  const rootDir = path.resolve(options.rootDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) throw new Error(`Lint root directory does not exist: ${rootDir}`);

  const baseForbidden = options.forbiddenImports ?? DEFAULT_LINT_CONFIG.forbiddenImports;
  const skipDirs = new Set(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs);
  const invariants = options.invariants ?? DEFAULT_INVARIANTS_V262_CONFIG;

  const rules: ResolvedLintRules = {
    skipDirs, allowedCastFiles: new Set(options.allowedCastFiles ?? DEFAULT_LINT_CONFIG.allowedCastFiles),
    forbiddenImports: options.noFrameworks ? [...new Set([...baseForbidden, 'react', 'vue'])] : [...baseForbidden],
    platformDirs: options.boundaryDirs?.platform ?? DEFAULT_LINT_CONFIG.boundaryDirs.platform,
    selectorDirs: options.boundaryDirs?.selectors ?? DEFAULT_LINT_CONFIG.boundaryDirs.selectors,
    controllerDirs: options.boundaryDirs?.controllers ?? DEFAULT_LINT_CONFIG.boundaryDirs.controllers,
    readability: options.readability ?? DEFAULT_LINT_CONFIG.readability,
    strictHygiene: options.strictHygiene, functions: options.functions, structure: options.structure, invariants, strictClosedParams: options.strictClosedParams,
  };

  const tsMod = (await import('typescript')).default;
  const files = collectTsFiles(rootDir, rules.skipDirs);
  const newFunctionFiles = resolveNewFnFiles(rootDir, files, options.functions);
  const perFile = files.map((file) => lintSingleFile(tsMod, file, rootDir, newFunctionFiles ? { ...rules, newFunctionFiles } : rules));
  const violations = perFile.flatMap((r) => r.violations); const warnings: string[] = perFile.flatMap((r) => r.warnings);

  const emptyDirsCfg = options.emptyDirs ?? DEFAULT_EMPTY_DIRS_CONFIG;
  const emptyHits = checkEmptyDirectories(rootDir, emptyDirsCfg, rules.skipDirs).map((hit) => `${hit.dir}: empty directory is forbidden; remove or allowlist via lint.emptyDirs.allowlist`);
  const siblingCfg = options.siblingPaths ?? DEFAULT_SIBLING_PATHS_CONFIG;
  const siblingHits = checkSiblingRepoPaths(rootDir, siblingCfg, rules.skipDirs).map((hit) => `${hit.file}:${hit.line}: hardcoded sibling-repo path (${hit.snippet}) is forbidden; use package-resolved CLI or config instead (RFC-001 §7.8)`);

  (emptyDirsCfg.mode === RULE_MODE.AUDIT ? warnings : violations).push(...emptyHits);
  (siblingCfg.mode === RULE_MODE.AUDIT ? warnings : violations).push(...siblingHits);
  if (options.structure) {
    const structure = options.structure;
    const landingMode = resolveDirectoryLandingReadmesMode(structure);

    if (structure.mode !== RULE_MODE.OFF || structure.spaSrcTopology.mode !== RULE_MODE.OFF || landingMode !== RULE_MODE.OFF) {
      const structHits = checkRepoStructure(tsMod, rootDir, perFile.map((r) => r.metric), rules.skipDirs, structure);
      for (const hit of structHits) {
        if (hit.includes('RFC-001-SPA-SRC-TOPOLOGY') || hit.includes('RFC-001-SPA-LAYER-BOUNDARIES')) {
          (structure.spaSrcTopology.mode === RULE_MODE.AUDIT ? warnings : structure.spaSrcTopology.mode === RULE_MODE.ENFORCE ? violations : []).push(hit);
        } else if (hit.includes('RFC-001-DIRECTORY-LANDING-README')) {
          (landingMode === RULE_MODE.AUDIT ? warnings : landingMode === RULE_MODE.ENFORCE ? violations : []).push(hit);
        } else {
          (structure.mode === RULE_MODE.AUDIT ? warnings : structure.mode === RULE_MODE.ENFORCE ? violations : []).push(hit);
        }
      }
    }

    if (structure.mode !== RULE_MODE.OFF) warnings.push(...checkWorkflowHygieneWarnings(rootDir, new Set(structure.allowedFiles), structure));
    if (structure.dependencyDepth && structure.dependencyDepth.mode !== RULE_MODE.OFF) {
      const depthRes = checkWorkspaceDependencyDepth(rootDir, structure.dependencyDepth);
      warnings.push(...depthRes.warnings);
      violations.push(...depthRes.violations);
    }

    const encapRes = runEncapsulationChecks(tsMod, rootDir, files, structure, {
      allowedFiles: new Set(structure.allowedFiles), allowedDirs: new Set(structure.allowedDirs), skipDirs: rules.skipDirs,
    });
    warnings.push(...encapRes.warnings);
    violations.push(...encapRes.violations);

    const granularRes = runGranularImportsChecks(tsMod, rootDir, files, structure.granularImports);
    warnings.push(...granularRes.warnings);
    violations.push(...granularRes.violations);
  }

  if (options.placement && options.placement.mode !== RULE_MODE.OFF) {
    const placementRes = runPlacementChecks(tsMod, rootDir, files, options.placement);
    warnings.push(...placementRes.warnings); violations.push(...placementRes.violations);
  }

  if (invariants.mode !== RULE_MODE.OFF && invariants.workspaceDepAndDirHygiene !== RULE_MODE.OFF) {
    const wsHits = checkWorkspaceDepAndDirHygiene(tsMod, rootDir, skipDirs, new Set(invariants.allowedGhostDirs));
    if (invariants.workspaceDepAndDirHygiene === RULE_MODE.WARN) warnings.push(...wsHits); else violations.push(...wsHits);
  }

  const zeroDepCfg = options.zeroDepSharedContracts ?? DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG; if (zeroDepCfg.mode !== RULE_MODE.OFF) { const z = checkZeroDepSharedContracts(tsMod, rootDir, zeroDepCfg); warnings.push(...z.warnings); violations.push(...z.violations); }
  const hydrationCfg = options.atomicHydrationAndRouteCommit ?? DEFAULT_ATOMIC_HYDRATION_CONFIG; if (hydrationCfg.mode !== RULE_MODE.OFF) { const h = checkAtomicHydrationAndRouteCommit(tsMod, rootDir, hydrationCfg, skipDirs); warnings.push(...h.warnings); violations.push(...h.violations); }

  const coupledCfg = options.totalCoupledRegistries ?? DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG; if (coupledCfg.mode !== RULE_MODE.OFF) { const c = checkTotalCoupledRegistries(tsMod, rootDir, coupledCfg, skipDirs); warnings.push(...c.warnings); violations.push(...c.violations); }
  const closedEnumsCfg = options.closedWorldEnums ?? DEFAULT_CLOSED_WORLD_ENUMS_CONFIG; if (closedEnumsCfg.mode !== RULE_MODE.OFF) { const e = checkClosedWorldEnums(tsMod, rootDir, closedEnumsCfg, skipDirs); warnings.push(...e.warnings); violations.push(...e.violations); }

  const purityCfg = options.prodBundlePurity ?? DEFAULT_PROD_BUNDLE_PURITY_CONFIG; if (purityCfg.mode !== RULE_MODE.OFF) { const p = checkProdBundlePurity(tsMod, rootDir, purityCfg, skipDirs); warnings.push(...p.warnings); violations.push(...p.violations); }
  const uxCfg = options.uxFloor ?? DEFAULT_UX_FLOOR_CONFIG; if (uxCfg.mode !== RULE_MODE.OFF) { const u = checkUxFloorStatic(rootDir, uxCfg, skipDirs); warnings.push(...u.warnings); violations.push(...u.violations); }

  const pkCfg = options.portKernel ?? DEFAULT_PORT_KERNEL_CONFIG; if (pkCfg.mode !== RULE_MODE.OFF) { const pk = checkPortKernel(tsMod, rootDir, pkCfg, skipDirs); warnings.push(...pk.warnings); violations.push(...pk.violations); }
  const orphanCfg = options.orphanDeferred ?? DEFAULT_ORPHAN_DEFERRED_CONFIG; if (orphanCfg.mode !== ORPHAN_DEFERRED_MODE.OFF) { const od = checkOrphanDeferredModules(tsMod, rootDir, orphanCfg, skipDirs, files); warnings.push(...od.warnings); violations.push(...od.violations); }

  const uiCopyCfg = options.inlineUiCopy ?? DEFAULT_INLINE_UI_COPY_CONFIG; if (uiCopyCfg.mode !== RULE_MODE.OFF) { const uc = checkInlineUiCopy(tsMod, rootDir, uiCopyCfg, skipDirs); warnings.push(...uc.warnings); violations.push(...uc.violations); }
  const cfgDefCfg = options.configDefaults ?? DEFAULT_CONFIG_DEFAULTS_CONFIG; if (cfgDefCfg.mode !== RULE_MODE.OFF) { const cd = checkRepeatedConfigDefaults(tsMod, rootDir, cfgDefCfg, skipDirs); warnings.push(...cd.warnings); violations.push(...cd.violations); }

  const regexCfg = options.regexDiscipline ?? DEFAULT_REGEX_DISCIPLINE_CONFIG; if (regexCfg.statefulMode !== RULE_MODE.OFF || regexCfg.repeatedMode !== RULE_MODE.OFF) { const rd = checkRegexDiscipline(tsMod, rootDir, regexCfg, skipDirs); warnings.push(...rd.warnings); violations.push(...rd.violations); }
  violations.push(...checkEscapeHatchConfig(tsMod, rootDir, { ...(options.waiversPath === undefined ? {} : { waiversPath: options.waiversPath }), ...(options.waiverNow === undefined ? {} : { now: options.waiverNow }) }));

  const waived = applyWaiversToLintViolations({ rootDir, violations, ...(options.waiversPath === undefined ? {} : { waiversPath: options.waiversPath }), ...(options.waiverNow === undefined ? {} : { now: options.waiverNow }), ...(options.skipWaivers === undefined ? {} : { skipWaivers: options.skipWaivers }) });
  return { ok: waived.violations.length === 0, filesScanned: files.length, violations: waived.violations, ...(warnings.length > 0 ? { warnings } : {}), ...(waived.waiverTelemetry === undefined ? {} : { waiverTelemetry: waived.waiverTelemetry }), ...(waived.violations.length > 0 ? { remediationHints: collectLintRemediationHints(waived.violations, rootDir) } : {}) };
};
