import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { INVARIANT_RATCHET_MODE, type InvariantRatchetMode } from '@build-once-spa/contracts/governance';
import { DEFAULT_STRICT_CLOSED_PARAMS_CONFIG } from '../config/defaults/lintDefaults.ts';
import type { ReadabilityConfig } from '../config/types/governance.ts';
import type { ResolvedLintInvariantsV262Config } from './v262/types.ts';
import type { ResolvedLintStrictClosedParamsConfig } from './strictClosedParams/types.ts';
import type { ResolvedLintFunctionsConfig, ResolvedLintStrictHygieneConfig } from '../config/types/lintPolicy.ts';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { collectCoreAstViolations } from './astRuleChecks.ts';
import { checkDomainTypeModuleFile } from './domainTypesCheck.ts';
import { checkSingleLifecycleOwner } from './lifecycle/lifecycleOwnerCheck.ts';
import { isAllowedLintFile, matchesAnyFolder } from './lintPathUtils.ts';
import { checkPairedGlobalListeners } from './lifecycle/pairedGlobalListenersCheck.ts';
import { checkAntiGolf } from './readability/antiGolfCheck.ts';
import { computeFileLocMetric } from './readability/modularLoc.ts';
import { checkSemanticReadability } from './readability/readabilityChecks.ts';
import { checkStrictHygiene } from './strictHygieneChecks.ts';
import { checkStrictClosedParams } from './strictClosedParams/strictClosedParamsCheck.ts';
import { countExportedClasses, type FileStructureMetric } from './structureCheck.ts';
import { checkPreferArrowFunctions } from './v254/preferArrowFunctionsCheck.ts';
import { checkExhaustiveTypedRegistries } from './v262/exhaustiveRegistryCheck.ts';
import { checkLazyNonEntryRoutes } from './v262/lazyNonEntryRoutesRule.ts';
import { checkNoStaticDeferredImport } from './v262/noStaticDeferredImportRule.ts';
import { checkNoSynonymAliases } from './v262/noSynonymAliasesCheck.ts';
import { checkReflectAnyEscape } from './v262/reflectEscapeCheck.ts';
import { checkSoundTypeGuards } from './v262/soundTypeGuardsRule.ts';

/** Normalized rule set passed into `lintSingleFile`. */
export interface ResolvedLintRules {
  readonly skipDirs: ReadonlySet<string>;
  readonly allowedCastFiles: ReadonlySet<string>;
  readonly forbiddenImports: readonly string[];
  readonly platformDirs: readonly string[];
  readonly selectorDirs: readonly string[];
  readonly controllerDirs: readonly string[];
  readonly readability: ReadabilityConfig;
  readonly strictHygiene: ResolvedLintStrictHygieneConfig | undefined;
  readonly functions?: ResolvedLintFunctionsConfig | undefined;
  readonly newFunctionFiles?: ReadonlySet<string> | undefined;
  readonly structure: ResolvedLintStructureConfig | undefined;
  readonly invariants?: ResolvedLintInvariantsV262Config | undefined;
  readonly strictClosedParams?: ResolvedLintStrictClosedParamsConfig | undefined;
}

/** Runs AST, readability, strict-hygiene, and domain-type checks on one TypeScript source file. */
export const lintSingleFile = (
  ts: typeof TsModule,
  filePath: string,
  rootDir: string,
  rules: ResolvedLintRules,
): { violations: string[]; warnings: string[]; metric: FileStructureMetric } => {
  const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const text = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);

  const inPlatform = matchesAnyFolder(rel, rules.platformDirs);
  const inSelectors = matchesAnyFolder(rel, rules.selectorDirs);
  const inControllers = matchesAnyFolder(rel, rules.controllerDirs);
  const isTest = rel.includes('__tests__') || rel.startsWith('tests/') || rel.includes('.test.');
  const allowCast = isAllowedLintFile(rel, rules.allowedCastFiles);

  const violations = collectCoreAstViolations({
    ts, sf, text, relPath: rel, inPlatform, inSelectors, inControllers, isTest, allowCast,
    forbiddenImports: rules.forbiddenImports,
  });
  const warnings: string[] = [];

  if (!isTest) {
    violations.push(...checkSemanticReadability(ts, sf, text, rel, rules.readability));
    const antiGolfMode = rules.readability.antiGolf?.mode ?? INVARIANT_RATCHET_MODE.WARN;
    if (antiGolfMode !== INVARIANT_RATCHET_MODE.OFF) {
      const antiGolfHits = checkAntiGolf(ts, sf, text, rel, rules.readability.antiGolf);
      if (antiGolfMode === INVARIANT_RATCHET_MODE.ERROR) violations.push(...antiGolfHits);
      else warnings.push(...antiGolfHits);
    }
    violations.push(...checkSingleLifecycleOwner(ts, sf, rel, isTest));
    violations.push(...checkPairedGlobalListeners(ts, sf, rel, isTest));

    if (rules.strictHygiene && rules.strictHygiene.mode !== 'off') {
      const strictHits = checkStrictHygiene({
        ts, sf, text, lines: text.split('\n'), relPath: rel, inPlatform, allowCast, policy: rules.strictHygiene,
      });
      if (rules.strictHygiene.mode === 'audit') warnings.push(...strictHits);
      else violations.push(...strictHits);
    }
    if (rules.functions && rules.functions.mode !== 'off') {
      const isNewFile = rules.newFunctionFiles?.has(path.resolve(rootDir, filePath));
      const fnHits = checkPreferArrowFunctions(ts, sf, text, rel, rules.functions, isNewFile);
      if (rules.functions.mode === 'audit') warnings.push(...fnHits);
      else violations.push(...fnHits);
    }
  }

  const inv = rules.invariants;
  if (inv && inv.mode !== INVARIANT_RATCHET_MODE.OFF && !isAllowedLintFile(rel, new Set(inv.allowedFiles))) {
    const route = (mode: InvariantRatchetMode, hits: readonly string[]): void => {
      if (mode === INVARIANT_RATCHET_MODE.WARN) warnings.push(...hits);
      else if (mode === INVARIANT_RATCHET_MODE.ERROR) violations.push(...hits);
    };

    if (inv.noReflectAnyEscape !== INVARIANT_RATCHET_MODE.OFF) {
      route(inv.noReflectAnyEscape, checkReflectAnyEscape(ts, sf, text, rel, {
        isTest,
        inPlatform,
        allowCast,
      }));
    }

    if (inv.noSynonymAliases !== INVARIANT_RATCHET_MODE.OFF) {
      route(inv.noSynonymAliases, checkNoSynonymAliases(ts, sf, text, rel, isTest));
    }

    if (inv.exhaustiveTypedRegistries !== INVARIANT_RATCHET_MODE.OFF) {
      route(inv.exhaustiveTypedRegistries, checkExhaustiveTypedRegistries(ts, sf, rel, isTest));
    }

    if (inv.soundTypeGuards !== INVARIANT_RATCHET_MODE.OFF) {
      route(inv.soundTypeGuards, checkSoundTypeGuards(ts, sf, rel, isTest));
    }

    if (inv.lazyNonEntryRoutes !== INVARIANT_RATCHET_MODE.OFF) {
      const lazyRes = checkLazyNonEntryRoutes(ts, sf, rel, isTest, inv.eagerEntryRoutes);
      route(inv.lazyNonEntryRoutes, lazyRes.hits);
      warnings.push(...lazyRes.advisories);
    }

    if (inv.noStaticDeferredImport !== INVARIANT_RATCHET_MODE.OFF) {
      route(inv.noStaticDeferredImport, checkNoStaticDeferredImport(ts, sf, rel, isTest));
    }
  }

  const strictClosedMode = rules.strictClosedParams?.mode ?? DEFAULT_STRICT_CLOSED_PARAMS_CONFIG.mode;
  if (!isTest && strictClosedMode !== INVARIANT_RATCHET_MODE.OFF) {
    const closedHits = checkStrictClosedParams(ts, sf, rel, isTest);
    if (strictClosedMode === INVARIANT_RATCHET_MODE.WARN) warnings.push(...closedHits);
    else violations.push(...closedHits);
  }

  const structureCfg = rules.structure;
  const domainTypeHits =
    !isTest && structureCfg && structureCfg.mode !== 'off'
      ? checkDomainTypeModuleFile(ts, sf, rel, structureCfg)
      : undefined;
  const locMetric = computeFileLocMetric(ts, sf, text, {
    excludeImportsAndJsDoc: structureCfg?.excludeImportsAndJsDoc ?? true,
    useFormattingInvariantLoc: structureCfg?.useFormattingInvariantLoc ?? true,
  });

  return {
    violations, warnings,
    metric: {
      relPath: rel,
      isTest,
      loc: locMetric.effectiveLoc,
      rawLoc: locMetric.rawLoc,
      modularLoc: locMetric.modularLoc,
      logicalAstLoc: locMetric.logicalAstLoc,
      effectiveLoc: locMetric.effectiveLoc,
      exportedClasses: countExportedClasses(ts, sf),
      ...(domainTypeHits?.length ? { domainTypeHits } : {}),
    },
  };
};
