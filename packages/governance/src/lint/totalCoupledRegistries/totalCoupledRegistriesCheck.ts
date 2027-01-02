import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkClosedWorldDispatch } from './closedWorldDispatchCheck.ts';
import { checkErrorCodeRegistries, type ErrorCodeParsedFile } from './errorCodeRegistryCheck.ts';
import { checkUncoupledPairedRegistries } from './pairedRegistryCheck.ts';
import { checkSilentFallbackResolvers } from './silentFallbackCheck.ts';
import type { ResolvedLintTotalCoupledRegistriesConfig, TotalCoupledRegistriesCheckResult } from './types.ts';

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
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;

const collectTargetTsFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const tsFiles: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (TEST_FILE_RE.test(rel)) continue;
      if (/\.(?:ts|tsx|mts|js|jsx|mjs)$/.test(entry.name)) tsFiles.push(fullPath);
    }
  };

  walk(rootDir);
  return tsFiles;
};

/** Validates `lint.totalCoupledRegistries` across TS/JS ASTs. */
export const checkTotalCoupledRegistries = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintTotalCoupledRegistriesConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): TotalCoupledRegistriesCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const tsFiles = collectTargetTsFiles(rootDir, skipDirs);
  const parsedFiles: ErrorCodeParsedFile[] = [];
  const hits: string[] = [];

  for (const filePath of tsFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const text = fs.readFileSync(filePath, 'utf8');
    const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
    parsedFiles.push({ relPath, sf });

    hits.push(...checkUncoupledPairedRegistries(ts, sf, relPath));
    hits.push(...checkSilentFallbackResolvers(ts, sf, relPath));
    hits.push(...checkClosedWorldDispatch(ts, sf, relPath));
  }
  hits.push(...checkErrorCodeRegistries(ts, parsedFiles));

  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: tsFiles.length }
    : { warnings: [], violations: hits, filesChecked: tsFiles.length };
};
