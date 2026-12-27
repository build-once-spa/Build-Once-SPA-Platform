import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '../config/defaults.ts';
import type { LintBoundaryDirsConfig, ReadabilityConfig } from '../config/types.ts';
import type { ResolvedLintStrictHygieneConfig } from '../config/strictLintPolicyTypes.ts';
import type { ResolvedLintStructureConfig } from '../config/structurePolicyTypes.ts';
import { DEFAULT_EMPTY_DIRS_CONFIG, type ResolvedLintEmptyDirsConfig } from '../config/emptyDirsPolicyTypes.ts';
import { collectCoreAstViolations } from './astRuleChecks.ts';
import { checkDomainTypeModuleFile } from './domainTypesCheck.ts';
import { checkEmptyDirectories } from './emptyDirCheck.ts';
import { collectTsFiles, isAllowedLintFile, matchesAnyFolder } from './lintPathUtils.ts';
import { checkSemanticReadability } from './readabilityChecks.ts';
import { DEFAULT_SIBLING_PATHS_CONFIG, type ResolvedLintSiblingPathsConfig } from '../config/lintPolicyTypes.ts';
import { checkSiblingRepoPaths } from './siblingPathCheck.ts';
import { checkStrictHygiene } from './strictHygieneChecks.ts';
import { checkRepoStructure, countExportedClasses, type FileStructureMetric } from './structureCheck.ts';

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

interface ResolvedLintRules {
  readonly skipDirs: ReadonlySet<string>;
  readonly allowedCastFiles: ReadonlySet<string>;
  readonly forbiddenImports: readonly string[];
  readonly platformDirs: readonly string[];
  readonly selectorDirs: readonly string[];
  readonly controllerDirs: readonly string[];
  readonly readability: ReadabilityConfig;
  readonly strictHygiene: ResolvedLintStrictHygieneConfig | undefined;
  readonly structure: ResolvedLintStructureConfig | undefined;
}

function lintSingleFile(
  ts: typeof TsModule,
  filePath: string,
  rootDir: string,
  rules: ResolvedLintRules,
): { violations: string[]; warnings: string[]; metric: FileStructureMetric } {
  const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const text = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);

  const inPlatform = matchesAnyFolder(rel, rules.platformDirs);
  const inSelectors = matchesAnyFolder(rel, rules.selectorDirs);
  const inControllers = matchesAnyFolder(rel, rules.controllerDirs);
  const isTest = rel.includes('__tests__') || rel.startsWith('tests/') || rel.includes('.test.');
  const allowCast = isAllowedLintFile(rel, rules.allowedCastFiles);

  const violations = collectCoreAstViolations({
    ts, sf, text, relPath: rel, inPlatform, inSelectors, inControllers, isTest, allowCast,
    forbiddenImports: rules.forbiddenImports,
  });
  const warnings: string[] = [];

  if (!isTest) {
    violations.push(...checkSemanticReadability(ts, sf, text, rel, rules.readability));
    if (rules.strictHygiene && rules.strictHygiene.mode !== 'off') {
      const strictHits = checkStrictHygiene({
        ts, sf, text, lines: text.split('\n'), relPath: rel, inPlatform, allowCast, policy: rules.strictHygiene,
      });
      if (rules.strictHygiene.mode === 'audit') warnings.push(...strictHits);
      else violations.push(...strictHits);
    }
  }

  const structureCfg = rules.structure;
  const domainTypeHits =
    !isTest && structureCfg && structureCfg.mode !== 'off'
      ? checkDomainTypeModuleFile(ts, sf, rel, structureCfg)
      : undefined;

  return {
    violations, warnings,
    metric: {
      relPath: rel, isTest, loc: text.split('\n').length, exportedClasses: countExportedClasses(ts, sf),
      ...(domainTypeHits?.length ? { domainTypeHits } : {}),
    },
  };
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
