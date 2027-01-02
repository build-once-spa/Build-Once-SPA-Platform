import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { isAllowedLintFile } from '../lintPathUtils.ts';

/** Options controlling relative import depth, `#` subpath validation, and tsconfig alias bans. */
export interface SubpathImportsCheckOptions {
  readonly maxRelativeDepth?: number;
  readonly forbidTsConfigPaths?: boolean;
  readonly allowedFiles?: ReadonlySet<string>;
  readonly allowedDirs?: ReadonlySet<string>;
  readonly skipDirs?: ReadonlySet<string>;
}

const isPlainRecord = (val: unknown): val is Record<string, unknown> => {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
};

const isUnderAllowedDir = (relPath: string, allowedDirs: ReadonlySet<string>): boolean => {
  return allowedDirs.has(path.posix.dirname(relPath)) || allowedDirs.has(relPath) || [...allowedDirs].some((a) => relPath.startsWith(`${a}/`));
};

export const countParentDepth = (specifier: string): number => {
  const segs = specifier.split('/');
  const firstNonParent = segs.findIndex((s) => s !== '..');
  return firstNonParent === -1 ? segs.length : firstNonParent;
};

const findNearestPackageImports = (
  fileDir: string,
  resolvedRoot: string,
  cache: Map<string, Record<string, unknown> | null>,
): Record<string, unknown> | null => {
  for (let cur = fileDir; ; cur = path.dirname(cur)) {
    const pkgPath = path.join(cur, PACKAGE_MANIFEST_FILENAME);
    if (fs.existsSync(pkgPath)) {
      if (cache.has(pkgPath)) return cache.get(pkgPath) ?? null;
      let parsed: Record<string, unknown> | null = null;
      try {
        const raw: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        parsed = isPlainRecord(raw) && isPlainRecord(raw['imports']) ? raw['imports'] : null;
      } catch {
        parsed = null;
      }
      cache.set(pkgPath, parsed);
      return parsed;
    }

    const parent = path.dirname(cur);
    if (cur === resolvedRoot || parent === cur || path.relative(resolvedRoot, parent).startsWith('..')) return null;
  }
};

const matchesPackageImports = (specifier: string, importsMap: Record<string, unknown> | null): boolean => {
  if (!importsMap) return false;
  if (Object.prototype.hasOwnProperty.call(importsMap, specifier)) return importsMap[specifier] !== null;
  for (const [key, target] of Object.entries(importsMap)) {
    const starIdx = key.indexOf('*');
    if (target !== null && starIdx !== -1 && specifier.startsWith(key.slice(0, starIdx)) && specifier.endsWith(key.slice(starIdx + 1)) && specifier.length > key.length - 1) return true;
  }
  return false;
};

export const collectSpecifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): Array<{ specifier: string; line: number }> => {
  const specs: Array<{ specifier: string; line: number }> = [];
  const visit = (node: TsModule.Node): void => {
    let lit: TsModule.StringLiteralLike | undefined;
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) lit = node.moduleSpecifier;
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && (ts.isStringLiteral(node.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(node.arguments[0]))) lit = node.arguments[0];
    if (lit) specs.push({ specifier: lit.text, line: sf.getLineAndCharacterOfPosition(lit.getStart(sf)).line + 1 });
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return specs;
};

const checkTsConfigFiles = (
  ts: typeof TsModule,
  resolvedRoot: string,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
): string[] => {
  const pkgsDir = path.join(resolvedRoot, 'packages');
  const pkgTsconfigs =
    fs.existsSync(pkgsDir) && fs.statSync(pkgsDir).isDirectory()
      ? fs.readdirSync(pkgsDir, { withFileTypes: true }).filter((p) => p.isDirectory() && !skipDirs.has(p.name)).map((p) => path.join(pkgsDir, p.name, 'tsconfig.json'))
      : [];
  const hits: string[] = [];

  for (const cfgPath of [path.join(resolvedRoot, 'tsconfig.json'), ...pkgTsconfigs]) {
    if (!fs.existsSync(cfgPath)) continue;
    const rel = path.relative(resolvedRoot, cfgPath).replace(/\\/g, '/');
    if (isAllowedLintFile(rel, allowedFiles) || isUnderAllowedDir(rel, allowedDirs)) continue;

    const parsed = ts.readConfigFile(cfgPath, (p) => fs.readFileSync(p, 'utf8'));
    const comp = !parsed.error && isPlainRecord(parsed.config) && isPlainRecord(parsed.config['compilerOptions']) ? parsed.config['compilerOptions'] : null;
    if (!comp) continue;

    if (isPlainRecord(comp['paths']) && Object.keys(comp['paths']).length > 0) {
      hits.push(`${rel}:1: tsconfig compilerOptions.paths is forbidden; use package.json "imports" (RFC-001-SUBPATH-ABSOLUTE-IMPORTS)`);
    }
    if (typeof comp['baseUrl'] === 'string' && comp['baseUrl'].trim().length > 0) {
      hits.push(`${rel}:1: tsconfig compilerOptions.baseUrl is forbidden; use package.json "imports" (RFC-001-SUBPATH-ABSOLUTE-IMPORTS)`);
    }
  }
  return hits;
};

/** Checks parent-relative traversal depth, `#` package.json imports mappings, and tsconfig path aliases. */
export const checkSubpathAbsoluteImports = (
  ts: typeof TsModule,
  rootDir: string,
  tsFiles: readonly string[],
  options?: SubpathImportsCheckOptions,
): string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const maxDepth = options?.maxRelativeDepth ?? 1;
  const allowedFiles = options?.allowedFiles ?? new Set<string>();
  const allowedDirs = new Set([...(options?.allowedDirs ?? [])].map((d) => d.replace(/\\/g, '/').replace(/\/+$/, '')));

  const skipDirs = options?.skipDirs ?? new Set<string>();
  const pkgCache = new Map<string, Record<string, unknown> | null>();
  const hits: string[] = [];

  for (const filePath of tsFiles) {
    const absPath = path.isAbsolute(filePath) ? filePath : path.resolve(resolvedRoot, filePath);
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    if (relPath.split('/').some((seg) => seg === 'node_modules' || skipDirs.has(seg))) continue;
    if (isAllowedLintFile(relPath, allowedFiles) || isUnderAllowedDir(relPath, allowedDirs)) continue;

    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const { specifier, line } of collectSpecifiers(ts, sf)) {
      if (countParentDepth(specifier) > maxDepth) {
        hits.push(`${relPath}:${line}: deep relative import "${specifier}" exceeds depth ${maxDepth}; use #subpath imports (RFC-001-SUBPATH-ABSOLUTE-IMPORTS)`);
      }
      if (specifier.startsWith('#') && !matchesPackageImports(specifier, findNearestPackageImports(path.dirname(absPath), resolvedRoot, pkgCache))) {
        hits.push(`${relPath}:${line}: unmapped subpath import "${specifier}" missing from package.json "imports" (RFC-001-SUBPATH-ABSOLUTE-IMPORTS)`);
      }
    }
  }

  return (options?.forbidTsConfigPaths ?? true)
    ? [...hits, ...checkTsConfigFiles(ts, resolvedRoot, skipDirs, allowedFiles, allowedDirs)]
    : hits;
};
