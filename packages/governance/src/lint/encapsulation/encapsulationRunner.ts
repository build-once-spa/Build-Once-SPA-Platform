import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '#config/types/structurePolicy.ts';
import { checkModuleExports } from './moduleExportsCheck.ts';
import { checkUnusedExports } from './unusedExportsCheck.ts';
import { checkUnusedImports } from './unusedImportsCheck.ts';
import { checkUpwardImportDepth } from './upwardImportDepthCheck.ts';

/** Runs upward-import depth, module export-ceiling, and unused/test-only symbol checks together. */
export const runEncapsulationChecks = (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
  structure: ResolvedLintStructureConfig,
  options?: {
    readonly allowedFiles?: ReadonlySet<string>;
    readonly allowedDirs?: ReadonlySet<string>;
    readonly skipDirs?: ReadonlySet<string>;
  },
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  const warnings: string[] = [];
  const violations: string[] = [];

  for (const res of [
    checkUpwardImportDepth(ts, rootDir, allTsFiles, structure.upwardImportDepth, options),
    checkModuleExports(ts, rootDir, allTsFiles, structure.moduleExports),
    checkUnusedImports(ts, rootDir, allTsFiles, structure.unusedSymbols),
    checkUnusedExports(ts, rootDir, allTsFiles, structure.unusedSymbols),
  ]) {
    warnings.push(...res.warnings);
    violations.push(...res.violations);
  }

  return { warnings, violations };
};
