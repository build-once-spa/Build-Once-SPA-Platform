import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  'build',
  '.git',
  'cdk.out',
  'coverage',
  '__tests__',
  '__fixtures__',
  '__mocks__',
  'fixtures',
]);
const SOURCE_EXTS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.mjs',
  '.jsx',
]);

const shouldSkipDir = (name: string, relDir: string): boolean =>
  SKIP_DIRS.has(name) ||
  name.startsWith('dist') ||
  relDir === 'tests/helpers' ||
  relDir.startsWith('tests/helpers/') ||
  relDir.includes('/tests/helpers/');

const shouldIncludeFile = (name: string): boolean => {
  if (name.endsWith(DTS_EXTENSION) || name.includes('.test.') || name.includes('.spec.')) return false;
  return SOURCE_EXTS.has(path.extname(name));
};

/** Recursively collects non-test, non-dist source files under `rootDir`. */
export const collectRepoSourceFiles = (dir: string, rootDir: string, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const relDir = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (!shouldSkipDir(entry.name, relDir)) collectRepoSourceFiles(fullPath, rootDir, out);
    } else if (entry.isFile() && shouldIncludeFile(entry.name)) {
      out.push(fullPath);
    }
  }
  return out;
};
