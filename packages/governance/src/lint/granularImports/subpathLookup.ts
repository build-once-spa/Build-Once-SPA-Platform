import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { WorkspacePackageEntry } from '#lint/encapsulation/specifierResolver.ts';
import { pickTargetString, readJsonMap, toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import { collectExportedSymbolsFromEntry } from './subpathExportCollector.ts';

/** Cached mapping of exported symbol names to declared non-root `package.json#exports` subpaths. */
export interface PackageSubpathIndex {
  readonly pkgName: string;
  readonly pkgDir: string;
  readonly symbolToSubpaths: ReadonlyMap<string, readonly string[]>;
}

/** Per-run cache keyed by resolved package directory path. */
export type SubpathLookupCache = Map<string, PackageSubpathIndex | null>;

/** Creates an empty per-run symbol-to-subpath lookup cache. */
export const createSubpathLookupCache = (): SubpathLookupCache => {
  return new Map();
};

const locatePackageDir = (
  pkgName: string,
  fromAbsFile: string,
  rootDir: string,
  workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>,
): string | null => {
  const ws = workspacePkgs.get(pkgName);
  if (ws) return ws.pkgDir;

  const pkgParts = pkgName.split('/');
  const stop = path.resolve(rootDir);
  let cur = path.dirname(path.resolve(fromAbsFile));

  while (cur.startsWith(stop)) {
    const candidate = path.join(cur, 'node_modules', ...pkgParts);
    if (fs.existsSync(path.join(candidate, PACKAGE_MANIFEST_FILENAME))) return candidate;
    if (cur === stop) break;
    cur = path.dirname(cur);
  }

  const rootFallback = path.join(stop, 'node_modules', ...pkgParts);
  return fs.existsSync(path.join(rootFallback, PACKAGE_MANIFEST_FILENAME)) ? rootFallback : null;
};

/** Builds or returns a cached `PackageSubpathIndex` for `pkgName` from workspace or `node_modules`. */
export const getPackageSubpathIndex = (
  ts: typeof TsModule,
  pkgName: string,
  fromAbsFile: string,
  rootDir: string,
  workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>,
  cache: SubpathLookupCache,
): PackageSubpathIndex | null => {
  const rawDir = locatePackageDir(pkgName, fromAbsFile, rootDir, workspacePkgs);
  if (!rawDir) return null;

  const pkgDir = fs.existsSync(rawDir) ? fs.realpathSync(rawDir) : rawDir;
  if (cache.has(pkgDir)) return cache.get(pkgDir) ?? null;

  const pkgMap = readJsonMap(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME));
  const expMap = toObjectMap(pkgMap?.get('exports'));
  if (!expMap) {
    cache.set(pkgDir, null);
    return null;
  }

  const subpathsBySymbol = new Map<string, Set<string>>();
  for (const [subKey, targetVal] of expMap.entries()) {
    if (subKey === '.' || subKey === './package.json' || subKey === './legacy' || !subKey.startsWith('./') || subKey.includes('*')) continue;

    const rawTarget = pickTargetString(targetVal);
    if (!rawTarget) continue;

    for (const sym of collectExportedSymbolsFromEntry(ts, pkgDir, rawTarget)) {
      let set = subpathsBySymbol.get(sym);
      if (!set) {
        set = new Set();
        subpathsBySymbol.set(sym, set);
      }
      set.add(subKey);
    }
  }

  const frozen = new Map<string, readonly string[]>();
  for (const [sym, set] of subpathsBySymbol.entries()) frozen.set(sym, [...set].sort());

  const index: PackageSubpathIndex = { pkgName, pkgDir, symbolToSubpaths: frozen };
  cache.set(pkgDir, index);
  return index;
};

/** Returns the exact narrower package subpath (`@scope/pkg/sub`) when `symbolName` is uniquely exposed there. */
export const lookupUniqueSubpathForSymbol = (index: PackageSubpathIndex, symbolName: string): string | null => {
  const matches = index.symbolToSubpaths.get(symbolName);
  if (!matches || matches.length !== 1) return null;
  const subKey = matches[0];
  return subKey && subKey.startsWith('./') ? `${index.pkgName}/${subKey.slice(2)}` : null;
};
