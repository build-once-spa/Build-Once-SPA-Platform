import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import {
  BARREL_INDEX_FILE,
  findSourceDirectories,
  isAllowedLintFile,
  isTestFileName,
  TS_SOURCE_EXT,
} from '../lintPathUtils.ts';
import {
  CATALOG_FILE_RE,
  collectLocalBindings,
  hasRuntimeValueExport,
  isBehavioralStatement,
} from './mirroredTestClassifier.ts';

/** Configuration for validating mirrored co-located unit tests on behavioral modules. */
export interface MirroredTestsConfig {
  readonly sourceRoots: readonly string[];
  readonly allowedFiles: ReadonlySet<string>;
  readonly allowedDirs: ReadonlySet<string>;
}

const EXEMPT_NAMES: ReadonlySet<string> = new Set([BARREL_INDEX_FILE, 'types.ts', 'main.ts']);
const TYPES_SUBDIR_RE = /(?:^|\/)types\/[^/]+\.ts$/;

const hasFolderContractTest = (dir: string): boolean => {
  const testDir = path.join(dir, '__tests__');
  if (!fs.existsSync(testDir)) return false;
  return fs
    .readdirSync(testDir, { withFileTypes: true })
    .some((e) => e.isFile() && isTestFileName(e.name));
};

/** Requires every non-exempt behavioral module `<dir>/<name>.ts` to have `<dir>/__tests__/<name>.test.ts` and exempted static catalogs to have a folder contract test. */
export const checkMirroredUnitTests = (
  ts: typeof TsModule,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  options: MirroredTestsConfig,
): string[] => {
  const allowedDirs = new Set([...options.allowedDirs].map((d) => d.replace(/\\/g, '/').replace(/\/+$/, '')));
  const dirs = findSourceDirectories(rootDir, options.sourceRoots, new Set([...skipDirs, '__tests__', 'tests']), allowedDirs)
    .sort((a, b) => a.relDir.localeCompare(b.relDir));
  const hits: string[] = [];

  for (const { dir, relDir } of dirs) {
    if ([...allowedDirs].some((a) => relDir === a || relDir.startsWith(`${a}/`)) || /(?:^|\/)(?:__tests__|tests)(?:\/|$)/.test(relDir)) continue;
    const folderHasContractTest = hasFolderContractTest(dir);

    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isFile() || !entry.name.endsWith(TS_SOURCE_EXT) || entry.name.endsWith(DTS_EXTENSION)) continue;
      if (isTestFileName(entry.name) || EXEMPT_NAMES.has(entry.name)) continue;

      const relPath = `${relDir}/${entry.name}`;
      if (TYPES_SUBDIR_RE.test(relPath) || isAllowedLintFile(relPath, options.allowedFiles)) continue;

      const fullPath = path.join(dir, entry.name);
      const sf = ts.createSourceFile(fullPath, fs.readFileSync(fullPath, 'utf8'), ts.ScriptTarget.Latest, true);
      const locals = collectLocalBindings(ts, sf);
      const isCatalog = CATALOG_FILE_RE.test(entry.name);
      if (!sf.statements.some((s) => isBehavioralStatement(ts, s, isCatalog, locals))) {
        if (hasRuntimeValueExport(ts, sf) && !folderHasContractTest) {
          hits.push(`${relPath}:1: static catalog/constants module requires a folder-level contract test under ${relDir}/__tests__/*.test.ts (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)`);
        }
        continue;
      }

      const stem = entry.name.slice(0, -3);
      if (!fs.existsSync(path.join(dir, '__tests__', `${stem}.test.ts`))) {
        hits.push(`${relPath}:1: missing mirrored unit test ${relDir}/__tests__/${stem}.test.ts (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)`);
      }
    }
  }

  return hits;
};
