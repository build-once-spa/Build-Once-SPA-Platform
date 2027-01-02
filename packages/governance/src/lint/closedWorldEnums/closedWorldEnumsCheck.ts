import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkComputedEnumKeys } from './computedEnumKeysCheck.ts';
import { checkCrossPackageSeamDuplicates } from './crossPackageSeamCheck.ts';
import { checkDuplicatedEnumArrays } from './duplicatedEnumArrayCheck.ts';
import { checkDuplicatedProtocolLiterals } from './duplicatedProtocolLiteralsCheck.ts';
import { discoverPackageEnums, resolvePackageRoot } from './enumDiscovery.ts';
import { checkEnumUsage } from './enumUsageCheck.ts';
import { checkL0LiteralLifting } from './l0LiftingCheck.ts';
import { checkLooseStringDispatch } from './looseStringDispatchCheck.ts';
import type {
  ClosedWorldEnumsCheckResult,
  DiscoveredFrozenEnum,
  DiscoveredUnion,
  ParsedSourceFile,
  ResolvedLintClosedWorldEnumsConfig,
} from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', '.git', 'cdk.out', 'coverage',
]);
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|__fixtures__|__mocks__)\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;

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

/** Validates `lint.closedWorldEnums` across non-test TS/JS ASTs. */
export const checkClosedWorldEnums = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintClosedWorldEnumsConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): ClosedWorldEnumsCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const tsFiles = collectTargetTsFiles(rootDir, skipDirs);
  const parsedFiles: ParsedSourceFile[] = tsFiles.map((filePath) => {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const packageRoot = resolvePackageRoot(filePath, rootDir);
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    return {
      filePath,
      relPath,
      packageRoot,
      sf,
    };
  });

  const filesByPkg = new Map<string, ParsedSourceFile[]>();
  for (const file of parsedFiles) {
    const list = filesByPkg.get(file.packageRoot) ?? [];
    list.push(file);
    filesByPkg.set(file.packageRoot, list);
  }

  const allUnions: DiscoveredUnion[] = [];
  const allFrozen: DiscoveredFrozenEnum[] = [];
  const hits: string[] = [];

  for (const pkgFiles of filesByPkg.values()) {
    const { unions, frozenEnums } = discoverPackageEnums(ts, pkgFiles);
    allUnions.push(...unions);
    allFrozen.push(...frozenEnums);
    hits.push(...checkDuplicatedEnumArrays(ts, pkgFiles));
    hits.push(...checkDuplicatedProtocolLiterals(ts, pkgFiles));
    hits.push(...checkLooseStringDispatch(ts, pkgFiles));
  }

  hits.push(...checkEnumUsage(ts, parsedFiles, allUnions, allFrozen));
  hits.push(...checkComputedEnumKeys(ts, parsedFiles, allFrozen));
  hits.push(...checkL0LiteralLifting(ts, parsedFiles, allUnions, allFrozen));
  hits.push(...checkCrossPackageSeamDuplicates(ts, rootDir, parsedFiles, allUnions, allFrozen));

  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: parsedFiles.length }
    : { warnings: [], violations: hits, filesChecked: parsedFiles.length };
};
