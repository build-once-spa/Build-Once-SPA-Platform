import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_FUNCTIONS_CONFIG } from '#config/defaults/lintDefaults.ts';
import type { ResolvedLintFunctionsConfig } from '#config/types/lintPolicy.ts';
import { countModuleExports } from '#lint/encapsulation/moduleExportsCheck.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { collectSpecifiers, countParentDepth } from '#lint/v249/subpathImportsCheck.ts';
import { checkPreferArrowFunctions } from '#lint/v254/preferArrowFunctionsCheck.ts';
import type { RepoEncapsulationMetrics } from './repoMetricsModel.ts';

const STRICT_ARROW_POLICY: ResolvedLintFunctionsConfig = {
  ...DEFAULT_FUNCTIONS_CONFIG,
  mode: 'enforce',
  strictness: 1,
  newFilesStrictness: 1,
  allowedCases: { ...DEFAULT_FUNCTIONS_CONFIG.allowedCases, explicitThisParam: false },
};

const isTestRelPath = (relPath: string): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  return (
    isTestFileName(path.basename(norm)) ||
    norm.startsWith('tests/') ||
    norm.includes('/tests/') ||
    norm.includes('__tests__/') ||
    norm.includes('__fixtures__/')
  );
};

const countArrowFunctions = (ts: typeof TsModule, sf: TsModule.SourceFile): number => {
  let arrows = 0;
  const visit = (node: TsModule.Node): void => {
    if (ts.isArrowFunction(node)) arrows += 1;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return arrows;
};

/** Computes export density, upward relative import depth, and arrow-first purity metrics across non-test TS files. */
export const collectRepoEncapsulationMetrics = (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
): RepoEncapsulationMetrics => {
  const resolvedRoot = path.resolve(rootDir);
  let filesScanned = 0;
  let totalExports = 0;
  let maxExportsPerFile = 0;

  let maxUpwardRelativeImportDepth = 0;
  let nonArrowFunctionCount = 0;
  let arrowFunctionCount = 0;

  for (const absFile of allTsFiles) {
    const relPath = path.relative(resolvedRoot, absFile).replace(/\\/g, '/');
    if (isTestRelPath(relPath)) continue;

    filesScanned += 1;
    const text = fs.readFileSync(absFile, 'utf8');
    const sf = ts.createSourceFile(absFile, text, ts.ScriptTarget.Latest, true);

    const fileExports = countModuleExports(ts, sf).totalExports;
    totalExports += fileExports;
    if (fileExports > maxExportsPerFile) maxExportsPerFile = fileExports;

    for (const { specifier } of collectSpecifiers(ts, sf)) {
      const depth = countParentDepth(specifier);
      if (depth > maxUpwardRelativeImportDepth) maxUpwardRelativeImportDepth = depth;
    }

    nonArrowFunctionCount += checkPreferArrowFunctions(ts, sf, text, relPath, STRICT_ARROW_POLICY, true).length;
    arrowFunctionCount += countArrowFunctions(ts, sf);
  }

  const meanExportsPerFile = filesScanned === 0 ? 0 : Number((totalExports / filesScanned).toFixed(2));
  const totalFunctions = arrowFunctionCount + nonArrowFunctionCount;
  const arrowFirstPct = totalFunctions === 0 ? 100 : Number(((arrowFunctionCount / totalFunctions) * 100).toFixed(2));

  return {
    filesScanned,
    maxExportsPerFile,
    meanExportsPerFile,
    maxUpwardRelativeImportDepth,
    nonArrowFunctionCount,
    arrowFunctionCount,
    arrowFirstPct,
  };
};
