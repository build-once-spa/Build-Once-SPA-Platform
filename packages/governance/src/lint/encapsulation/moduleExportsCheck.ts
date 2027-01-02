import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintModuleExportsConfig } from '#config/types/encapsulationPolicy.ts';
import { BARREL_INDEX_FILE } from '#lint/lintPathUtils.ts';
import { ENCAPSULATION_MODES, ENCAPSULATION_RULE_IDS } from './constants.ts';
import { resolveTargetTsFiles } from './newFilesResolver.ts';

/** Per-module export counts split by runtime values, types, and re-exports. */
export interface ModuleExportCounts {
  readonly valueExports: number;
  readonly typeExports: number;
  readonly reexports: number;
  readonly totalExports: number;
}

const matchesAllowlist = (relPath: string, allowlist: readonly string[]): boolean => {
  return allowlist.some((pattern) => {
    const clean = pattern.replace(/\\/g, '/').replace(/\/+$/, '');
    return clean.endsWith('*') ? relPath.startsWith(clean.slice(0, -1)) : relPath === clean;
  });
};

const shouldSkipModuleFile = (relPath: string, policy: ResolvedLintModuleExportsConfig): boolean => {
  const base = path.basename(relPath);
  const isTest = relPath.includes('__tests__') || relPath.startsWith('tests/') || relPath.includes('.test.');
  if (policy.excludeTests && isTest) return true;
  if (policy.excludeBarrels && (base === BARREL_INDEX_FILE || base === 'index.mts')) return true;
  if (policy.excludeTypeModules && (base === 'types.ts' || relPath.includes('/types/') || relPath.startsWith('types/'))) return true;
  return matchesAllowlist(relPath, policy.allowlist);
};

/** Counts top-level runtime value exports, type exports, and re-exports in one TypeScript file. */
export const countModuleExports = (ts: typeof TsModule, sf: TsModule.SourceFile): ModuleExportCounts => {
  let valueExports = 0;
  let typeExports = 0;
  let reexports = 0;

  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st)) {
      const n = st.exportClause && ts.isNamedExports(st.exportClause) ? st.exportClause.elements.length : 1;
      if (st.isTypeOnly) typeExports += n;
      else reexports += n;
      continue;
    }

    if (ts.isExportAssignment(st)) {
      valueExports += 1;
      continue;
    }
    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) : undefined;
    if (!mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;

    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) typeExports += 1;
    else if (ts.isVariableStatement(st)) valueExports += st.declarationList.declarations.length;
    else valueExports += 1;
  }

  return {
    valueExports,
    typeExports,
    reexports,
    totalExports: valueExports + typeExports + reexports,
  };
};

/** Enforces configurable runtime-value and total-export ceilings per target module (`RFC-001-MODULE-EXPORT-CEILING`). */
export const checkModuleExports = (
  ts: typeof TsModule,
  rootDir: string,
  candidateTsFiles: readonly string[],
  policy: ResolvedLintModuleExportsConfig,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF) return { warnings: [], violations: [] };

  const resolvedRoot = path.resolve(rootDir);
  const targets = resolveTargetTsFiles(resolvedRoot, candidateTsFiles, policy);
  const hits: string[] = [];

  for (const absPath of targets) {
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    if (shouldSkipModuleFile(relPath, policy)) continue;

    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    const counts = countModuleExports(ts, sf);

    if (counts.valueExports > policy.maxValueExports) {
      hits.push(`${relPath}:1: module exports ${counts.valueExports} runtime values (max ${policy.maxValueExports}; ${ENCAPSULATION_RULE_IDS.MODULE_EXPORT_CEILING})`);
    }
    if (policy.maxTotalExports !== undefined && counts.totalExports > policy.maxTotalExports) {
      hits.push(`${relPath}:1: module exports ${counts.totalExports} total bindings (max ${policy.maxTotalExports}; ${ENCAPSULATION_RULE_IDS.MODULE_EXPORT_CEILING})`);
    }
  }

  return policy.mode === ENCAPSULATION_MODES.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
