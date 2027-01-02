import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { ORPHAN_DEFERRED_GENERIC_PARENTS } from '#config/defaults/orphanDeferredRuleDefaults.ts';

const GENERIC_PARENT_SET: ReadonlySet<string> = new Set(ORPHAN_DEFERRED_GENERIC_PARENTS);

const TS_EXTS = [
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Extracts static `import`, re-export, and dynamic `import('...')` specifiers from a TypeScript AST. */
export const collectImportSpecifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): readonly string[] => {
  const specs: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      specs.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length > 0) {
      const first = node.arguments[0];
      if (first && ts.isStringLiteral(first)) specs.push(first.text);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return specs;
};

/** Package `"imports"` map paired with its owning directory. */
export interface PackageImportsInfo {
  readonly dir: string;
  readonly imports: Readonly<Record<string, string>>;
}

const readPackageImports = (pkgDir: string): PackageImportsInfo | null => {
  const pkgPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return null;

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!isRecord(parsed) || !isRecord(parsed['imports'])) return null;

    const imports: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed['imports'])) {
      if (typeof v === 'string') imports[k] = v;
    }

    return { dir: pkgDir, imports };
  } catch {
    return null;
  }
};

/** Finds nearest `package.json` `"imports"` map for a given file directory. */
export const findNearestPackageImports = (
  fileDir: string,
  rootDir: string,
  cache: Map<string, PackageImportsInfo | null>,
): PackageImportsInfo | null => {
  let cur = path.resolve(fileDir);
  const stop = path.resolve(rootDir);

  while (true) {
    if (cache.has(cur)) return cache.get(cur) ?? null;

    const info = readPackageImports(cur);
    if (info) {
      cache.set(cur, info);
      return info;
    }

    if (cur === stop || path.dirname(cur) === cur) break;
    cur = path.dirname(cur);
  }

  cache.set(fileDir, null);
  return null;
};

const resolveExistingTsFile = (candidate: string): string | null => {
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return path.resolve(candidate);

  for (const ext of TS_EXTS) {
    if (fs.existsSync(`${candidate}${ext}`)) return path.resolve(`${candidate}${ext}`);
  }

  for (const ext of TS_EXTS) {
    const idx = path.join(candidate, `index${ext}`);
    if (fs.existsSync(idx)) return path.resolve(idx);
  }

  return null;
};

/** Resolves relative or `#subpath` import specifiers to an existing TypeScript file path. */
export const resolveImportTarget = (
  fromFile: string,
  specifier: string,
  rootDir: string,
  pkgCache: Map<string, PackageImportsInfo | null>,
): string | null => {
  if (specifier.startsWith('.')) {
    return resolveExistingTsFile(path.resolve(path.dirname(fromFile), specifier));
  }

  if (!specifier.startsWith('#')) return null;

  const pkg = findNearestPackageImports(path.dirname(fromFile), rootDir, pkgCache);
  if (!pkg) return null;

  const exact = pkg.imports[specifier];
  if (exact) return resolveExistingTsFile(path.resolve(pkg.dir, exact));

  for (const [pattern, target] of Object.entries(pkg.imports)) {
    const starIdx = pattern.indexOf('*');
    if (starIdx === -1) continue;

    const prefix = pattern.slice(0, starIdx);
    const suffix = pattern.slice(starIdx + 1);
    if (specifier.startsWith(prefix) && specifier.endsWith(suffix)) {
      const wildcard = specifier.slice(prefix.length, specifier.length - suffix.length);
      return resolveExistingTsFile(path.resolve(pkg.dir, target.replace('*', wildcard)));
    }
  }

  return null;
};

/** Returns the generic bucket directory name if `relPath` sits directly in a non-domain `deferred/` bucket. */
export const detectGenericDeferredBucket = (
  relPath: string,
  deferredDirNames: readonly string[],
): string | null => {
  const parts = relPath.split('/');
  const dirSet = new Set(deferredDirNames);

  for (let i = 0; i < parts.length - 1; i += 1) {
    const seg = parts[i];
    if (!seg || !dirSet.has(seg)) continue;

    const parent = i > 0 ? (parts[i - 1] ?? '') : '';
    if (GENERIC_PARENT_SET.has(parent)) return seg;
  }

  return null;
};
