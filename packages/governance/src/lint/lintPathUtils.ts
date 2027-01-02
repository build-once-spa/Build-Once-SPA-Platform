import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

/** Canonical TypeScript source file extension. */
export const TS_SOURCE_EXT = '.ts' as const;

/** Canonical barrel entrypoint filename. */
export const BARREL_INDEX_FILE = 'index.ts' as const;

/** Recursively collects non-declaration `.ts` files under `dir` while skipping `skipDirs`. */
export const collectTsFiles = (dir: string, skipDirs: ReadonlySet<string>, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, skipDirs, out);
    else if (entry.name.endsWith(TS_SOURCE_EXT) && !entry.name.endsWith(DTS_EXTENSION)) out.push(full);
  }

  return out;
};

/** Returns true when a normalized relative path resides inside one of the named folders. */
export const matchesAnyFolder = (relPath: string, folders: readonly string[]): boolean => {
  return folders.some((folder) => relPath.includes(`/${folder}/`) || relPath.startsWith(`${folder}/`));
};

/** Returns true when a normalized relative path matches any allowlisted filename or trailing path segment. */
export const isAllowedLintFile = (relPath: string, allowedSet: ReadonlySet<string>): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  const base = path.basename(norm);
  const tailTwo = norm.split('/').slice(-2).join('/');

  return allowedSet.has(base) || allowedSet.has(norm) || allowedSet.has(tailTwo);
};

/** Returns true when a filename represents a `.test.*` or `.spec.*` test file. */
export const isTestFileName = (name: string): boolean => {
  return name.includes('.test.') || name.includes('.spec.');
};

const collectSourceSubdirs = (
  dir: string,
  rootDir: string,
  isRoot: boolean,
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  out: Array<{ dir: string; relDir: string; isRoot: boolean }>,
): void => {
  const relDir = path.relative(rootDir, dir).replace(/\\/g, '/');
  if (allowedDirs.has(relDir)) return;

  out.push({ dir, relDir, isRoot });
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || skipDirs.has(entry.name) || entry.name.startsWith('__')) continue;
    collectSourceSubdirs(path.join(dir, entry.name), rootDir, false, skipDirs, allowedDirs, out);
  }
};

/** Discovers non-test source directories under configured `sourceRoots` (`src`, `packages/<pkg>/src`). */
export const findSourceDirectories = (
  rootDir: string,
  sourceRoots: readonly string[],
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
): Array<{ dir: string; relDir: string; isRoot: boolean }> => {
  const dirs: Array<{ dir: string; relDir: string; isRoot: boolean }> = [];

  for (const rootName of sourceRoots) {
    const base = path.join(rootDir, rootName);
    if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) continue;

    if (rootName === 'packages') {
      for (const pkg of fs.readdirSync(base, { withFileTypes: true })) {
        if (!pkg.isDirectory() || skipDirs.has(pkg.name)) continue;
        const pkgSrc = path.join(base, pkg.name, 'src');
        if (fs.existsSync(pkgSrc) && fs.statSync(pkgSrc).isDirectory()) {
          collectSourceSubdirs(pkgSrc, rootDir, true, skipDirs, allowedDirs, dirs);
        }
      }
      continue;
    }

    collectSourceSubdirs(base, rootDir, true, skipDirs, allowedDirs, dirs);
  }

  return dirs;
};
