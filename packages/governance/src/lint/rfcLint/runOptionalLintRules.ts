import type * as TsModule from 'typescript';
import {
  DEFAULT_ATOMIC_HYDRATION_CONFIG,
  DEFAULT_CLOSED_WORLD_ENUMS_CONFIG,
  DEFAULT_CONFIG_DEFAULTS_CONFIG,
  DEFAULT_INLINE_UI_COPY_CONFIG,
  DEFAULT_ORPHAN_DEFERRED_CONFIG,
  DEFAULT_PORT_KERNEL_CONFIG,
  DEFAULT_PROD_BUNDLE_PURITY_CONFIG,
  DEFAULT_REGEX_DISCIPLINE_CONFIG,
  DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG,
  DEFAULT_UX_FLOOR_CONFIG,
  DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG,
} from '#config/defaults/lintDefaults.ts';
import { ORPHAN_DEFERRED_MODE } from '#config/defaults/orphanDeferredDefaults.ts';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkAtomicHydrationAndRouteCommit } from '../atomicHydration/atomicHydrationCheck.ts';
import { checkClosedWorldEnums } from '../closedWorldEnums/closedWorldEnumsCheck.ts';
import { checkRepeatedConfigDefaults } from '../configDefaults/configDefaultsCheck.ts';
import { checkOrphanDeferredModules } from '../orphanDeferred/orphanDeferredCheck.ts';
import { checkPortKernel } from '../portKernel/portKernelCheck.ts';
import { checkProdBundlePurity } from '../prodBundlePurity/prodBundlePurityCheck.ts';
import { checkRegexDiscipline } from '../regexDiscipline/regexDisciplineCheck.ts';
import { checkTotalCoupledRegistries } from '../totalCoupledRegistries/totalCoupledRegistriesCheck.ts';
import { checkInlineUiCopy } from '../uiCopy/inlineUiCopyCheck.ts';
import { checkUxFloorStatic } from '../uxFloor/uxFloorCheck.ts';
import { checkZeroDepSharedContracts } from '../zeroDepContracts/zeroDepSharedContractsCheck.ts';
import type { RfcLintOptions } from '../rfcLint.ts';

/** Executes optional AST/static rule packs configured on `RfcLintOptions`. */
export const runOptionalLintRules = (
  tsMod: typeof TsModule,
  rootDir: string,
  files: readonly string[],
  skipDirs: ReadonlySet<string>,
  options: RfcLintOptions,
  warnings: string[],
  violations: string[],
): void => {
  const zeroDepCfg = options.zeroDepSharedContracts ?? DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG;
  if (zeroDepCfg.mode !== RULE_MODE.OFF) {
    const z = checkZeroDepSharedContracts(tsMod, rootDir, zeroDepCfg);
    warnings.push(...z.warnings);
    violations.push(...z.violations);
  }

  const hydrationCfg = options.atomicHydrationAndRouteCommit ?? DEFAULT_ATOMIC_HYDRATION_CONFIG;
  if (hydrationCfg.mode !== RULE_MODE.OFF) {
    const h = checkAtomicHydrationAndRouteCommit(tsMod, rootDir, hydrationCfg, skipDirs);
    warnings.push(...h.warnings);
    violations.push(...h.violations);
  }

  const coupledCfg = options.totalCoupledRegistries ?? DEFAULT_TOTAL_COUPLED_REGISTRIES_CONFIG;
  if (coupledCfg.mode !== RULE_MODE.OFF) {
    const c = checkTotalCoupledRegistries(tsMod, rootDir, coupledCfg, skipDirs);
    warnings.push(...c.warnings);
    violations.push(...c.violations);
  }

  const closedEnumsCfg = options.closedWorldEnums ?? DEFAULT_CLOSED_WORLD_ENUMS_CONFIG;
  if (closedEnumsCfg.mode !== RULE_MODE.OFF) {
    const e = checkClosedWorldEnums(tsMod, rootDir, closedEnumsCfg, skipDirs);
    warnings.push(...e.warnings);
    violations.push(...e.violations);
  }

  const purityCfg = options.prodBundlePurity ?? DEFAULT_PROD_BUNDLE_PURITY_CONFIG;
  if (purityCfg.mode !== RULE_MODE.OFF) {
    const p = checkProdBundlePurity(tsMod, rootDir, purityCfg, skipDirs);
    warnings.push(...p.warnings);
    violations.push(...p.violations);
  }

  const uxCfg = options.uxFloor ?? DEFAULT_UX_FLOOR_CONFIG;
  if (uxCfg.mode !== RULE_MODE.OFF) {
    const u = checkUxFloorStatic(rootDir, uxCfg, skipDirs);
    warnings.push(...u.warnings);
    violations.push(...u.violations);
  }

  const pkCfg = options.portKernel ?? DEFAULT_PORT_KERNEL_CONFIG;
  if (pkCfg.mode !== RULE_MODE.OFF) {
    const pk = checkPortKernel(tsMod, rootDir, pkCfg, skipDirs);
    warnings.push(...pk.warnings);
    violations.push(...pk.violations);
  }

  const orphanCfg = options.orphanDeferred ?? DEFAULT_ORPHAN_DEFERRED_CONFIG;
  if (orphanCfg.mode !== ORPHAN_DEFERRED_MODE.OFF) {
    const od = checkOrphanDeferredModules(tsMod, rootDir, orphanCfg, skipDirs, files);
    warnings.push(...od.warnings);
    violations.push(...od.violations);
  }

  const uiCopyCfg = options.inlineUiCopy ?? DEFAULT_INLINE_UI_COPY_CONFIG;
  if (uiCopyCfg.mode !== RULE_MODE.OFF) {
    const uc = checkInlineUiCopy(tsMod, rootDir, uiCopyCfg, skipDirs);
    warnings.push(...uc.warnings);
    violations.push(...uc.violations);
  }

  const cfgDefCfg = options.configDefaults ?? DEFAULT_CONFIG_DEFAULTS_CONFIG;
  if (cfgDefCfg.mode !== RULE_MODE.OFF) {
    const cd = checkRepeatedConfigDefaults(tsMod, rootDir, cfgDefCfg, skipDirs);
    warnings.push(...cd.warnings);
    violations.push(...cd.violations);
  }

  const regexCfg = options.regexDiscipline ?? DEFAULT_REGEX_DISCIPLINE_CONFIG;
  if (regexCfg.statefulMode !== RULE_MODE.OFF || regexCfg.repeatedMode !== RULE_MODE.OFF) {
    const rd = checkRegexDiscipline(tsMod, rootDir, regexCfg, skipDirs);
    warnings.push(...rd.warnings);
    violations.push(...rd.violations);
  }
};
