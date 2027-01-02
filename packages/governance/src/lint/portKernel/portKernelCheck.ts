import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkAdapterNotImplementedStubs } from './adapterStubCheck.ts';
import { checkUiProviderBranching } from './uiProviderBranchCheck.ts';
import type { PortKernelCheckResult, ResolvedLintPortKernelConfig } from './types.ts';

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

/** Validates `RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL` adapter-stub and UI provider-branching AST rules. */
export const checkPortKernel = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintPortKernelConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): PortKernelCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const tsFiles = collectTargetTsFiles(rootDir, skipDirs);
  const hits: string[] = [];

  for (const filePath of tsFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    hits.push(...checkAdapterNotImplementedStubs(ts, sf, relPath));
    hits.push(...checkUiProviderBranching(ts, sf, relPath));
  }

  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: tsFiles.length }
    : { warnings: [], violations: hits, filesChecked: tsFiles.length };
};
