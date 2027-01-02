import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { findSourceDirectories } from './lintPathUtils.ts';

const LEAF_TYPE_FILE_RE = /(?:^|\/)(?:types\.ts|types\/[^/]+\.ts)$/;
const AD_HOC_TYPES_RE = /^[A-Za-z0-9_-]+Types\.ts$/;
const TYPE_BARREL_EXPORT_RE = /from\s+['"]\.\/types(?:\/index)?(?:\.[jt]s)?['"]/;

const isTypeOnlyImport = (ts: typeof TsModule, stmt: TsModule.ImportDeclaration): boolean => {
  const clause = stmt.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;

  if (clause.name || !clause.namedBindings || !ts.isNamedImports(clause.namedBindings)) {
    return false;
  }

  return clause.namedBindings.elements.every((el) => el.isTypeOnly);
};

const isTypeOnlyExport = (ts: typeof TsModule, stmt: TsModule.ExportDeclaration, isTypesIndex: boolean): boolean => {
  if (stmt.isTypeOnly) return true;
  if (isTypesIndex && !stmt.exportClause) return true;
  if (!stmt.exportClause || !ts.isNamedExports(stmt.exportClause)) return false;

  return stmt.exportClause.elements.every((el) => el.isTypeOnly);
};

const isAllowedLeafStatement = (ts: typeof TsModule, stmt: TsModule.Statement, isTypesIndex: boolean): boolean => {
  if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt) || ts.isEmptyStatement(stmt)) {
    return true;
  }

  if (ts.isImportDeclaration(stmt)) return isTypeOnlyImport(ts, stmt);
  if (ts.isExportDeclaration(stmt)) return isTypeOnlyExport(ts, stmt, isTypesIndex);

  return false;
};

/** Validates leaf-only purity, empty boilerplate, and ad-hoc `*Types.ts` names for one file. */
export const checkDomainTypeModuleFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const norm = relPath.replace(/\\/g, '/');
  if (norm.endsWith(DTS_EXTENSION)) return [];

  const hits: string[] = [];
  const baseName = path.basename(norm);
  const inTypesSubdir = /(?:^|\/)types\/[^/]+\.ts$/.test(norm);
  const isLeafTypeFile = LEAF_TYPE_FILE_RE.test(norm);
  const isTypesIndex = inTypesSubdir && baseName === 'index.ts';

  if (policy.noAdHocTypesFiles && !inTypesSubdir && AD_HOC_TYPES_RE.test(baseName)) {
    hits.push(`${norm}:1: ad-hoc *Types.ts module should be consolidated into <folder>/types.ts or <folder>/types/ (RFC-001-DOMAIN-TYPE-MODULES)`);
  }

  if (!isLeafTypeFile) return hits;

  let declCount = 0;
  for (const stmt of sf.statements) {
    if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt) || ts.isExportDeclaration(stmt)) {
      declCount += 1;
    }

    if (policy.domainTypePurity && !isAllowedLeafStatement(ts, stmt, isTypesIndex)) {
      const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
      hits.push(`${norm}:${line}: runtime statement in leaf-only type module is forbidden (RFC-001-DOMAIN-TYPE-MODULES)`);
    }
  }

  if (policy.noEmptyTypeModules && !isTypesIndex && declCount === 0) {
    hits.push(`${norm}:1: empty boilerplate type module declares no exported types (RFC-001-DOMAIN-TYPE-MODULES)`);
  }

  return hits;
};

/** Ensures source directories with `types.ts` or `types/index.ts` re-export them from `index.ts`. */
export const checkTypeBarrelReExports = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const banInternalBarrels = policy.granularImports.mode !== 'off' && policy.granularImports.checkNoUndeclaredBarrelFile;
  if (!policy.requireTypeBarrelReExport || banInternalBarrels) return [];

  const hits: string[] = [];
  const dirs = findSourceDirectories(rootDir, policy.sourceRoots, skipDirs, allowedDirs);

  for (const { dir, relDir, isRoot } of dirs) {
    if (isRoot) continue;

    const indexPath = path.join(dir, 'index.ts');
    const hasTypes = fs.existsSync(path.join(dir, 'types.ts')) || fs.existsSync(path.join(dir, 'types', 'index.ts'));
    if (!hasTypes || !fs.existsSync(indexPath)) continue;

    const barrelRel = `${relDir}/index.ts`;
    if (allowedFiles.has(barrelRel)) continue;

    const content = fs.readFileSync(indexPath, 'utf8');
    if (!TYPE_BARREL_EXPORT_RE.test(content)) {
      hits.push(`${barrelRel}:1: folder barrel should re-export ./types.ts or ./types/index.ts (RFC-001-DOMAIN-TYPE-MODULES)`);
    }
  }

  return hits;
};
