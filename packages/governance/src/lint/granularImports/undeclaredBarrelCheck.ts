import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import {
  pickTargetString,
  readJsonMap,
  resolveFileCandidate,
  toObjectMap,
} from '#lint/encapsulation/specifierHelpers.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { GRANULAR_CHECK_TAGS, NO_INTERNAL_BARRELS_RULE_ID } from './constants.ts';

const BARREL_FILE_NAMES = new Set(['index.ts', 'index.mts', 'index.js', 'index.mjs']);

/** Cached owning package metadata (`exports`/`main` declared targets and `imports` aliases). */
export interface OwningPackageExports {
  readonly pkgDir: string;
  readonly declaredFiles: ReadonlySet<string>;
  readonly importsMap: ReadonlyMap<string, unknown> | null;
}

const collectDeclaredTargets = (value: unknown, out: Set<string>): void => {
  if (typeof value === 'string') {
    const clean = value.replace(/^\.\//, '');
    out.add(clean);
    if (clean.startsWith('dist/') && /\.(?:m?js)$/.test(clean)) {
      const stem = clean.slice(5).replace(/\.(?:m?js)$/, '');
      out.add(`src/${stem}.ts`);
      out.add(`src/${stem}.mts`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectDeclaredTargets(item, out);
    return;
  }
  if (typeof value === 'object' && value !== null) { for (const child of Object.values(value)) collectDeclaredTargets(child, out); }
};

const resolveOwningPackageExports = (
  absFile: string,
  rootDir: string,
  cache: Map<string, OwningPackageExports | null>,
): OwningPackageExports | null => {
  const stop = path.resolve(rootDir);
  let cur = path.dirname(path.resolve(absFile));

  while (cur.startsWith(stop)) {
    if (cache.has(cur)) return cache.get(cur) ?? null;

    const pkgJson = path.join(cur, PACKAGE_MANIFEST_FILENAME);
    if (fs.existsSync(pkgJson)) {
      const map = readJsonMap(pkgJson);
      const declaredFiles = new Set<string>();
      const mainField = map?.get('main');

      if (typeof mainField === 'string') collectDeclaredTargets(mainField, declaredFiles);
      const expField = map?.get('exports');
      if (expField !== undefined) collectDeclaredTargets(expField, declaredFiles);

      const entry: OwningPackageExports = {
        pkgDir: cur,
        declaredFiles,
        importsMap: toObjectMap(map?.get('imports')),
      };
      cache.set(cur, entry);
      return entry;
    }

    if (cur === stop) break;
    cur = path.dirname(cur);
  }
  return null;
};

/** Flags any `index.*` barrel not declared in its owning package's `package.json` `"exports"` or `"main"`. */
export const checkUndeclaredBarrelFile = (
  absFile: string,
  relPath: string,
  rootDir: string,
  cache: Map<string, OwningPackageExports | null>,
): string[] => {
  if (!BARREL_FILE_NAMES.has(path.basename(absFile))) return [];
  const norm = relPath.replace(/\\/g, '/');
  if (norm.includes('__tests__/') || norm.includes('__fixtures__/')) return [];

  const owner = resolveOwningPackageExports(absFile, rootDir, cache);
  if (!owner || owner.pkgDir === path.resolve(rootDir)) return [];

  const pkgRel = path.relative(owner.pkgDir, path.resolve(absFile)).replace(/\\/g, '/');
  if (owner.declaredFiles.has(pkgRel)) return [];

  return [
    `${norm}:1: ${GRANULAR_CHECK_TAGS.NO_UNDECLARED_BARREL_FILE}: internal barrel "${norm}" is not declared in owning package.json "exports" (${NO_INTERNAL_BARRELS_RULE_ID})`,
  ];
};

const resolveAliasTarget = (owner: OwningPackageExports, spec: string): string | null => {
  if (!owner.importsMap) return null;

  const direct = owner.importsMap.get(spec);
  if (direct !== undefined) {
    const raw = pickTargetString(direct);
    return raw ? resolveFileCandidate(owner.pkgDir, raw) : null;
  }

  for (const [pattern, target] of owner.importsMap.entries()) {
    const star = pattern.indexOf('*');
    if (star < 0) continue;

    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (!spec.startsWith(prefix) || !spec.endsWith(suffix)) continue;

    const raw = pickTargetString(target);
    if (raw) {
      const matched = spec.slice(prefix.length, suffix.length > 0 ? -suffix.length : undefined);
      return resolveFileCandidate(owner.pkgDir, raw.replace('*', matched));
    }
  }
  return null;
};

/** Flags relative or `#alias` imports resolving to an undeclared internal `index.ts` barrel. */
export const checkInternalBarrelImportsInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  absFile: string,
  rootDir: string,
  cache: Map<string, OwningPackageExports | null>,
): string[] => {
  const norm = relPath.replace(/\\/g, '/');
  if (isTestFileName(path.basename(norm)) || norm.includes('__tests__/') || norm.startsWith('tests/')) return [];

  const owner = resolveOwningPackageExports(absFile, rootDir, cache);
  if (!owner || owner.pkgDir === path.resolve(rootDir)) return [];

  const hits: string[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if ((!ts.isImportDeclaration(st) && !ts.isExportDeclaration(st)) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const spec = st.moduleSpecifier.text;
    const isRel = spec === '.' || spec === '..' || spec.startsWith('./') || spec.startsWith('../');
    const isAlias = spec.startsWith('#');
    if (!isRel && !isAlias) continue;

    const target = isRel ? resolveFileCandidate(path.dirname(absFile), spec) : resolveAliasTarget(owner, spec);
    if (!target || !BARREL_FILE_NAMES.has(path.basename(target))) continue;

    const pkgRel = path.relative(owner.pkgDir, path.resolve(target)).replace(/\\/g, '/');
    if (owner.declaredFiles.has(pkgRel)) continue;

    const tag = isAlias ? GRANULAR_CHECK_TAGS.NO_ALIAS_BARREL_IMPORT : GRANULAR_CHECK_TAGS.NO_INTERNAL_BARREL_IMPORT;
    hits.push(`${norm}:${lineOf(st)}: ${tag}: barrel import "${spec}" must target the defining leaf file directly (${NO_INTERNAL_BARRELS_RULE_ID})`);
  }
  return hits;
};
