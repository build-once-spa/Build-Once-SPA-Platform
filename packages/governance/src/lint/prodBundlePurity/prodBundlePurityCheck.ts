import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import {
  checkProdPurityAst,
  DEFAULT_FORBIDDEN_MOCK_PACKAGES,
  isMockImportAllowlisted,
} from './prodPurityAstCheck.ts';
import { checkProdPurityTsconfigs } from './prodPurityTsconfigCheck.ts';
import type { ProdBundlePurityCheckResult, ResolvedLintProdBundlePurityConfig } from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  '.git',
  'cdk.out',
  'coverage',
]);
const TEST_OR_STORY_FILE_RE = /(?:^|\/)(?:__tests__|__fixtures__|__mocks__)\/|\.(?:test|spec|stories)\.[cm]?[jt]sx?$|\.d\.ts$/;

const collectProdSourceFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const files: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }

      if (!entry.isFile() || !/\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (!TEST_OR_STORY_FILE_RE.test(rel)) files.push(fullPath);
    }
  };

  walk(rootDir);
  return files;
};

/** Validates `RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE` across production ASTs and emitting `tsconfig*.json` files. */
export const checkProdBundlePurity = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintProdBundlePurityConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): ProdBundlePurityCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const forbiddenPackages = [...new Set([...DEFAULT_FORBIDDEN_MOCK_PACKAGES, ...config.forbiddenPackages])];
  const files = collectProdSourceFiles(rootDir, skipDirs);
  const hits: string[] = [];

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    if (isMockImportAllowlisted(relPath, config.allowMockImports)) continue;
    const text = fs.readFileSync(filePath, 'utf8');
    const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
    hits.push(...checkProdPurityAst(ts, sf, relPath, forbiddenPackages));
  }

  hits.push(...checkProdPurityTsconfigs(ts, rootDir, skipDirs));

  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: files.length }
    : { warnings: [], violations: hits, filesChecked: files.length };
};
