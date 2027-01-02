import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import {
  pickTargetString,
  readJsonMap,
  resolveFileCandidate,
  toObjectMap,
  type JsonMap,
} from './specifierHelpers.ts';

/** Metadata for one workspace package discovered from `package.json`. */
export interface WorkspacePackageEntry {
  readonly name: string;
  readonly pkgDir: string;
  readonly pkgMap: JsonMap;
}

const matchSubpathPattern = (mapObj: JsonMap, key: string): string | null => {
  if (mapObj.has(key)) return pickTargetString(mapObj.get(key));

  for (const [pattern, target] of mapObj.entries()) {
    const star = pattern.indexOf('*');
    if (star < 0) continue;

    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (!key.startsWith(prefix) || !key.endsWith(suffix)) continue;

    const raw = pickTargetString(target);
    if (raw) return raw.replace('*', key.slice(prefix.length, suffix.length > 0 ? -suffix.length : undefined));
  }

  return null;
};

/** Discovers root and workspace packages under `packages/*` and `apps/*`. */
export const buildWorkspacePackageMap = (rootDir: string): ReadonlyMap<string, WorkspacePackageEntry> => {
  const resolvedRoot = path.resolve(rootDir);
  const map = new Map<string, WorkspacePackageEntry>();
  const dirs = [resolvedRoot];

  for (const container of ['packages', 'apps']) {
    const containerDir = path.join(resolvedRoot, container);
    if (!fs.existsSync(containerDir) || !fs.statSync(containerDir).isDirectory()) continue;
    for (const ent of fs.readdirSync(containerDir, { withFileTypes: true })) {
      if (ent.isDirectory() || ent.isSymbolicLink()) dirs.push(path.join(containerDir, ent.name));
    }
  }

  for (const pkgDir of dirs) {
    const pkgMap = readJsonMap(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME));
    const name = pkgMap?.get('name');
    if (pkgMap && typeof name === 'string') map.set(name, { name, pkgDir, pkgMap });
  }

  return map;
};

/** Collects canonical TypeScript source files exposed as `main`, `bin`, or `exports` entrypoints. */
export const collectPackageEntrypoints = (workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>): ReadonlySet<string> => {
  const entrypoints = new Set<string>();
  const addTarget = (pkgDir: string, val: unknown): void => {
    const target = pickTargetString(val);
    const resolved = target ? resolveFileCandidate(pkgDir, target) : null;
    if (resolved) entrypoints.add(resolved);
  };

  for (const pkg of workspacePkgs.values()) {
    addTarget(pkg.pkgDir, pkg.pkgMap.get('main'));
    addTarget(pkg.pkgDir, pkg.pkgMap.get('module'));

    const binVal = pkg.pkgMap.get('bin');
    const binMap = toObjectMap(binVal);
    if (typeof binVal === 'string') addTarget(pkg.pkgDir, binVal);
    else if (binMap) for (const v of binMap.values()) addTarget(pkg.pkgDir, v);

    const expMap = toObjectMap(pkg.pkgMap.get('exports'));
    if (expMap) for (const val of expMap.values()) addTarget(pkg.pkgDir, val);
  }

  return entrypoints;
};

/** Resolves relative, `#` subpath, and workspace package specifiers to a canonical `.ts` path when local. */
export const resolveImportSpecifier = (
  specifier: string,
  fromAbsFile: string,
  rootDir: string,
  workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>,
): string | null => {
  if (specifier.startsWith('./') || specifier.startsWith('../')) return resolveFileCandidate(path.dirname(fromAbsFile), specifier);

  if (specifier.startsWith('#')) {
    let cur = path.dirname(fromAbsFile);
    const stop = path.resolve(rootDir);

    while (cur.startsWith(stop)) {
      const importsMap = toObjectMap(readJsonMap(path.join(cur, PACKAGE_MANIFEST_FILENAME))?.get('imports'));
      const mapped = importsMap ? matchSubpathPattern(importsMap, specifier) : null;
      if (mapped) return resolveFileCandidate(cur, mapped);
      if (cur === stop) break;
      cur = path.dirname(cur);
    }

    return null;
  }

  const pkgName = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : (specifier.split('/')[0] ?? '');
  const entry = workspacePkgs.get(pkgName);
  if (!entry) return null;

  const subpath = specifier.length > pkgName.length ? `.${specifier.slice(pkgName.length)}` : '.';
  const expMap = toObjectMap(entry.pkgMap.get('exports'));
  const target = expMap ? matchSubpathPattern(expMap, subpath) : (subpath === '.' ? pickTargetString(entry.pkgMap.get('main')) : null);
  return target ? resolveFileCandidate(entry.pkgDir, target) : null;
};
