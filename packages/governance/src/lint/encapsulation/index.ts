export {
  ENCAPSULATION_DEFAULTS,
  ENCAPSULATION_MODES,
  ENCAPSULATION_RULE_IDS,
  ENCAPSULATION_SCOPES,
} from './constants.ts';
export { runEncapsulationChecks } from './encapsulationRunner.ts';
export { checkModuleExports, countModuleExports } from './moduleExportsCheck.ts';
export type { ModuleExportCounts } from './moduleExportsCheck.ts';
export { resolveNewlyAddedTsFiles, resolveTargetTsFiles } from './newFilesResolver.ts';
export {
  buildWorkspacePackageMap,
  collectPackageEntrypoints,
  resolveImportSpecifier,
} from './specifierResolver.ts';
export type { WorkspacePackageEntry } from './specifierResolver.ts';
export { checkUnusedExports, collectDeclaredExports } from './unusedExportsCheck.ts';
export type { DeclaredExportSymbol } from './unusedExportsCheck.ts';
export { checkUnusedImports, checkUnusedImportsInFile } from './unusedImportsCheck.ts';
export { checkUpwardImportDepth } from './upwardImportDepthCheck.ts';
