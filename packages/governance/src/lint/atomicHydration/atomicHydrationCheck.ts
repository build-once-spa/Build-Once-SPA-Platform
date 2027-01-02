import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkCssHydrationStability } from './cssStabilityCheck.ts';
import { checkUnguardedOverlayHydration } from './overlayHydrationCheck.ts';
import { checkPrematureRouteAttributeFlip } from './routeAttributeCheck.ts';
import type { AtomicHydrationCheckResult, ResolvedLintAtomicHydrationConfig } from './types.ts';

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

const collectTargetFiles = (rootDir: string, skipDirs: ReadonlySet<string>): { tsFiles: string[]; cssFiles: string[] } => {
  const tsFiles: string[] = [];
  const cssFiles: string[] = [];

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
      else if (entry.name.endsWith('.css')) cssFiles.push(fullPath);
    }
  };

  walk(rootDir);
  return { tsFiles, cssFiles };
};

/** Validates `lint.atomicHydrationAndRouteCommit` across TS/JS ASTs and CSS stylesheets. */
export const checkAtomicHydrationAndRouteCommit = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintAtomicHydrationConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): AtomicHydrationCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const { tsFiles, cssFiles } = collectTargetFiles(rootDir, skipDirs);
  const hits: string[] = [];

  for (const filePath of tsFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const text = fs.readFileSync(filePath, 'utf8');
    const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
    hits.push(...checkPrematureRouteAttributeFlip(ts, sf, relPath));
    hits.push(...checkUnguardedOverlayHydration(ts, sf, relPath));
    hits.push(...checkCssHydrationStability(text, relPath));
  }

  for (const filePath of cssFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const text = fs.readFileSync(filePath, 'utf8');
    hits.push(...checkCssHydrationStability(text, relPath));
  }

  const filesChecked = tsFiles.length + cssFiles.length;
  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked }
    : { warnings: [], violations: hits, filesChecked };
};
