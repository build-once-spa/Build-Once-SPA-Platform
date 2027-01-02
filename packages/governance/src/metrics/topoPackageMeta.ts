import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

/** Cached owning package metadata for topological module resolution. */
export interface PackageManifestMeta {
  readonly pkgRoot: string;
  readonly declaredTargets: ReadonlySet<string>;
  readonly importsMap: Readonly<Record<string, unknown>>;
}

const isPlainObj = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const collectExportTargets = (value: unknown, out: Set<string>): void => {
  if (typeof value === 'string') {
    const clean = value.replace(/^\.\//, '');
    out.add(clean);
    if (clean.startsWith('dist/') && clean.endsWith('.js')) {
      out.add(`src/${clean.slice(5, -3)}.ts`);
      out.add(`src/${clean.slice(5, -3)}.mts`);
    }
    return;
  }

  if (isPlainObj(value)) {
    for (const child of Object.values(value)) collectExportTargets(child, out);
  }
};

const readPackageMeta = (pkgDir: string): PackageManifestMeta | null => {
  const pkgPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return null;

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!isPlainObj(parsed)) return null;

    const targets = new Set<string>();
    if (typeof parsed['main'] === 'string') collectExportTargets(parsed['main'], targets);
    if (parsed['exports'] !== undefined) collectExportTargets(parsed['exports'], targets);
    const importsMap = isPlainObj(parsed['imports']) ? parsed['imports'] : {};

    return { pkgRoot: pkgDir, declaredTargets: targets, importsMap };
  } catch {
    return null;
  }
};

/** Finds and caches nearest owning `package.json` metadata for `absFile`. */
export const findNearestPackageMeta = (
  absFile: string,
  rootDir: string,
  cache: Map<string, PackageManifestMeta | null>,
): PackageManifestMeta | null => {
  let cur = path.dirname(absFile);
  const resolvedRoot = path.resolve(rootDir);

  while (cur.startsWith(resolvedRoot)) {
    if (cache.has(cur)) return cache.get(cur) ?? null;

    const meta = readPackageMeta(cur);
    if (meta) {
      cache.set(cur, meta);
      return meta;
    }

    if (cur === resolvedRoot) break;
    cur = path.dirname(cur);
  }
  return null;
};

/** Resolves relative and `#alias` import specifiers against known repository `.ts` modules. */
export const resolveTopoImportSpecifier = (
  fromRel: string,
  spec: string,
  rootDir: string,
  knownSet: ReadonlySet<string>,
  pkgMeta: PackageManifestMeta | null,
): string | null => {
  let candidateBase: string | null = null;

  if (spec.startsWith('.')) {
    candidateBase = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec));
  } else if (spec.startsWith('#') && pkgMeta) {
    for (const [pattern, rawTarget] of Object.entries(pkgMeta.importsMap)) {
      const targetStr = typeof rawTarget === 'string'
        ? rawTarget
        : (isPlainObj(rawTarget) && typeof rawTarget['@openclient/source'] === 'string' ? rawTarget['@openclient/source'] : null);
      if (!targetStr) continue;

      const star = pattern.indexOf('*');
      const matched = star === -1
        ? (spec === pattern ? targetStr : null)
        : (spec.startsWith(pattern.slice(0, star)) && spec.endsWith(pattern.slice(star + 1))
          ? targetStr.replace('*', spec.slice(star, spec.length - (pattern.length - star - 1)))
          : null);
      if (matched) {
        candidateBase = path.relative(rootDir, path.resolve(pkgMeta.pkgRoot, matched)).replace(/\\/g, '/');
        break;
      }
    }
  }

  if (!candidateBase) return null;

  const stem = candidateBase.replace(/\.(?:[cm]?js|[cm]?ts)$/, '');
  const hits = [
    candidateBase,
    `${stem}.ts`,
    `${stem}.mts`,
    `${stem}/index.ts`,
    `${stem}/index.mts`,
  ];
  return hits.find((c) => knownSet.has(c)) ?? null;
};
