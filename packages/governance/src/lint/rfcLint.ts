import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EMPTY_DIRS_CONFIG,
  DEFAULT_LINT_CONFIG,
  DEFAULT_SIBLING_PATHS_CONFIG,
} from '../config/defaults/index.ts';
import type {
  LintBoundaryDirsConfig,
  ReadabilityConfig,
  ResolvedLintEmptyDirsConfig,
  ResolvedLintSiblingPathsConfig,
  ResolvedLintStrictHygieneConfig,
  ResolvedLintStructureConfig,
} from '../config/types/index.ts';
import { checkEmptyDirectories } from './emptyDirCheck.ts';
import { lintSingleFile, type ResolvedLintRules } from './lintFileScanner.ts';
import { collectTsFiles } from './lintPathUtils.ts';
import { checkSiblingRepoPaths } from './siblingPathCheck.ts';
import { checkRepoStructure } from './structureCheck.ts';

/** Input configuration for running the parameterized RFC-001 TypeScript AST linter. */
export interface RfcLintOptions {
  readonly rootDir: string;
  readonly noFrameworks?: boolean;
  readonly skipDirs?: readonly string[];
  readonly allowedCastFiles?: readonly string[];
  readonly forbiddenImports?: readonly string[];
  readonly boundaryDirs?: LintBoundaryDirsConfig;
  readonly readability?: ReadabilityConfig;
  readonly emptyDirs?: ResolvedLintEmptyDirsConfig;
  readonly siblingPaths?: ResolvedLintSiblingPathsConfig;
  readonly strictHygiene?: ResolvedLintStrictHygieneConfig;
  readonly structure?: ResolvedLintStructureConfig;
}

/** Structured RFC-001 AST lint summary emitted by the CLI and programmatic API. */
export interface RfcLintReport {
  readonly ok: boolean;
  readonly filesScanned: number;
  readonly violations: readonly string[];
  readonly warnings?: readonly string[];
}

/** Runs the parameterized zero-escape-hatch RFC-001 TypeScript AST linter. */
export async function runRfcLint(options: RfcLintOptions): Promise<RfcLintReport> {
  const rootDir = path.resolve(options.rootDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    throw new Error(`Lint root directory does not exist: ${rootDir}`);
  }

  const baseForbidden = options.forbiddenImports ?? DEFAULT_LINT_CONFIG.forbiddenImports;
  const forbiddenImports = options.noFrameworks
    ? [...new Set([...baseForbidden, 'react', 'vue'])]
    : [...baseForbidden];

  const rules: ResolvedLintRules = {
    skipDirs: new Set(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs),
    allowedCastFiles: new Set(options.allowedCastFiles ?? DEFAULT_LINT_CONFIG.allowedCastFiles),
    forbiddenImports,
    platformDirs: options.boundaryDirs?.platform ?? DEFAULT_LINT_CONFIG.boundaryDirs.platform,
    selectorDirs: options.boundaryDirs?.selectors ?? DEFAULT_LINT_CONFIG.boundaryDirs.selectors,
    controllerDirs: options.boundaryDirs?.controllers ?? DEFAULT_LINT_CONFIG.boundaryDirs.controllers,
    readability: options.readability ?? DEFAULT_LINT_CONFIG.readability,
    strictHygiene: options.strictHygiene,
    structure: options.structure,
  };

  const tsMod = (await import('typescript')).default;
  const files = collectTsFiles(rootDir, rules.skipDirs);
  const perFile = files.map((file) => lintSingleFile(tsMod, file, rootDir, rules));
  const violations = perFile.flatMap((r) => r.violations);
  const warnings: string[] = perFile.flatMap((r) => r.warnings);

  const emptyDirsCfg = options.emptyDirs ?? DEFAULT_EMPTY_DIRS_CONFIG;
  const emptyHits = checkEmptyDirectories(rootDir, emptyDirsCfg, rules.skipDirs).map(
    (hit) => `${hit.dir}: empty directory is forbidden; remove or allowlist via lint.emptyDirs.allowlist`,
  );
  const siblingCfg = options.siblingPaths ?? DEFAULT_SIBLING_PATHS_CONFIG;
  const siblingHits = checkSiblingRepoPaths(rootDir, siblingCfg, rules.skipDirs).map(
    (hit) => `${hit.file}:${hit.line}: hardcoded sibling-repo path (${hit.snippet}) is forbidden; use package-resolved CLI or config instead (RFC-001 §7.8)`,
  );

  (emptyDirsCfg.mode === 'audit' ? warnings : violations).push(...emptyHits);
  (siblingCfg.mode === 'audit' ? warnings : violations).push(...siblingHits);
  if (options.structure && options.structure.mode !== 'off') {
    const structHits = checkRepoStructure(tsMod, rootDir, perFile.map((r) => r.metric), rules.skipDirs, options.structure);
    (options.structure.mode === 'audit' ? warnings : violations).push(...structHits);
  }

  return {
    ok: violations.length === 0,
    filesScanned: files.length,
    violations,
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}
