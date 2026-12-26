import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '../config/defaults.ts';
import type { LintBoundaryDirsConfig, ReadabilityConfig } from '../config/types.ts';
import {
  DEFAULT_EMPTY_DIRS_CONFIG,
  type ResolvedLintEmptyDirsConfig,
} from '../config/emptyDirsPolicyTypes.ts';
import { checkEmptyDirectories } from './emptyDirCheck.ts';
import { checkSemanticReadability } from './readabilityChecks.ts';
import {
  DEFAULT_SIBLING_PATHS_CONFIG,
  type ResolvedLintSiblingPathsConfig,
} from '../config/lintPolicyTypes.ts';
import { checkSiblingRepoPaths } from './siblingPathCheck.ts';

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
}

function collectTsFiles(dir: string, skipDirs: ReadonlySet<string>, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, skipDirs, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) out.push(full);
  }

  return out;
}

function matchesAnyFolder(relPath: string, folders: readonly string[]): boolean {
  return folders.some((folder) => relPath.includes(`/${folder}/`) || relPath.startsWith(`${folder}/`));
}

function isAllowedCastFile(relPath: string, allowedSet: ReadonlySet<string>): boolean {
  const norm = relPath.replace(/\\/g, '/');
  const base = path.basename(norm);

  return allowedSet.has(base) || allowedSet.has(norm) || allowedSet.has(norm.split('/').slice(-2).join('/'));
}

function matchesForbiddenImport(specifier: string, forbidden: readonly string[]): boolean {
  return forbidden.some((pkg) => specifier === pkg || specifier.startsWith(`${pkg}/`));
}

function lintSingleFile(
  ts: typeof TsModule,
  filePath: string,
  rootDir: string,
  rules: ResolvedLintRules,
): string[] {
  const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const text = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const violations: string[] = [];

  if (/@ts-(?:ignore|expect-error|nocheck)\b/.test(text)) {
    violations.push(`${rel}: forbidden ts suppression directive`);
  }

  const inPlatform = matchesAnyFolder(rel, rules.platformDirs);
  const inSelectors = matchesAnyFolder(rel, rules.selectorDirs);
  const inControllers = matchesAnyFolder(rel, rules.controllerDirs);
  const isTest = rel.includes('__tests__') || rel.startsWith('tests/') || rel.includes('.test.');
  const allowCast = isAllowedCastFile(rel, rules.allowedCastFiles);

  if (!isTest) {
    const stubMatch = /^\s*(?:\/\/|\*)\s*TODO\s*:\s*(?:implement|fill\s+in|placeholder|add\s+implementation)\b/im.exec(text);
    if (stubMatch) {
      const stubLine = text.slice(0, stubMatch.index).split('\n').length;
      violations.push(`${rel}:${stubLine}: unimplemented AI placeholder stub comment is forbidden (RFC-004 §3.6)`);
    }
  }

  function visit(node: TsModule.Node): void {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      violations.push(`${rel}:${line}: explicit any keyword is forbidden (RFC-001)`);
    }

    if (
      ts.isAsExpression(node) &&
      ts.isAsExpression(node.expression) &&
      node.expression.type.kind === ts.SyntaxKind.UnknownKeyword &&
      !allowCast
    ) {
      violations.push(`${rel}:${line}: double cast \`as unknown as\` outside quarantined boundary`);
    }

    if (
      rules.forbiddenImports.length > 0 &&
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      matchesForbiddenImport(node.moduleSpecifier.text, rules.forbiddenImports)
    ) {
      violations.push(`${rel}:${line}: forbidden framework import "${node.moduleSpecifier.text}"`);
    }

    if (
      !inPlatform &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'navigator' &&
      node.name.text === 'userAgent'
    ) {
      violations.push(`${rel}:${line}: navigator.userAgent access outside platform/ (RFC-001 §4.1)`);
    }

    if (
      !inSelectors &&
      ts.isPropertyAccessExpression(node) &&
      ts.isCallExpression(node.expression) &&
      ts.isPropertyAccessExpression(node.expression.expression) &&
      node.expression.expression.name.text === 'getState' &&
      /store/i.test(node.expression.expression.expression.getText(sf))
    ) {
      violations.push(`${rel}:${line}: direct store.getState().* read outside selectors/ (RFC-001 §7.3)`);
    }

    if (
      !isTest &&
      ts.isCatchClause(node) &&
      node.block.statements.length === 0 &&
      !/\/\/|\/\*/.test(text.slice(node.block.getStart(sf), node.block.getEnd()))
    ) {
      violations.push(`${rel}:${line}: silent empty catch block is forbidden in prod code (RFC-001 §8.2)`);
    }

    if (
      !isTest &&
      inControllers &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'process' &&
      node.name.text === 'env'
    ) {
      violations.push(`${rel}:${line}: direct process.env access inside controllers/ (RFC-001 §6.6)`);
    }

    if (
      !isTest &&
      ts.isThrowStatement(node) &&
      node.expression &&
      ts.isNewExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'Error' &&
      node.expression.arguments?.[0] &&
      ts.isStringLiteral(node.expression.arguments[0]) &&
      /^not\s+implemented\b/i.test(node.expression.arguments[0].text.trim())
    ) {
      violations.push(`${rel}:${line}: unimplemented Not-implemented placeholder throw is forbidden (RFC-004 §3.6)`);
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);

  if (!isTest) {
    violations.push(...checkSemanticReadability(ts, sf, text, rel, rules.readability));
  }

  return violations;
}

/** Runs the parameterized zero-escape-hatch RFC-001 TypeScript AST linter. */
export async function runRfcLint(options: RfcLintOptions): Promise<RfcLintReport> {
  const rootDir = path.resolve(options.rootDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    throw new Error(`Lint root directory does not exist: ${rootDir}`);
  }

  const forbiddenImports = [...(options.forbiddenImports ?? DEFAULT_LINT_CONFIG.forbiddenImports)];
  if (options.noFrameworks) {
    for (const fw of ['react', 'vue']) {
      if (!forbiddenImports.includes(fw)) forbiddenImports.push(fw);
    }
  }

  const rules: ResolvedLintRules = {
    skipDirs: new Set(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs),
    allowedCastFiles: new Set(options.allowedCastFiles ?? DEFAULT_LINT_CONFIG.allowedCastFiles),
    forbiddenImports,
    platformDirs: options.boundaryDirs?.platform ?? DEFAULT_LINT_CONFIG.boundaryDirs.platform,
    selectorDirs: options.boundaryDirs?.selectors ?? DEFAULT_LINT_CONFIG.boundaryDirs.selectors,
    controllerDirs: options.boundaryDirs?.controllers ?? DEFAULT_LINT_CONFIG.boundaryDirs.controllers,
    readability: options.readability ?? DEFAULT_LINT_CONFIG.readability,
  };

  const tsMod = (await import('typescript')).default;
  const files = collectTsFiles(rootDir, rules.skipDirs);
  const violations = files.flatMap((file) => lintSingleFile(tsMod, file, rootDir, rules));

  const emptyDirsCfg = options.emptyDirs ?? DEFAULT_EMPTY_DIRS_CONFIG;
  const emptyHits = checkEmptyDirectories(rootDir, emptyDirsCfg, rules.skipDirs).map(
    (hit) => `${hit.dir}: empty directory is forbidden; remove or allowlist via lint.emptyDirs.allowlist`,
  );

  const siblingCfg = options.siblingPaths ?? DEFAULT_SIBLING_PATHS_CONFIG;
  const siblingHits = checkSiblingRepoPaths(rootDir, siblingCfg, rules.skipDirs).map(
    (hit) => `${hit.file}:${hit.line}: hardcoded sibling-repo path (${hit.snippet}) is forbidden; use package-resolved CLI or config instead (RFC-001 §7.8)`,
  );

  const warnings: string[] = [];
  if (emptyDirsCfg.mode === 'audit') warnings.push(...emptyHits);
  else violations.push(...emptyHits);

  if (siblingCfg.mode === 'audit') warnings.push(...siblingHits);
  else violations.push(...siblingHits);

  return {
    ok: violations.length === 0,
    filesScanned: files.length,
    violations,
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}
