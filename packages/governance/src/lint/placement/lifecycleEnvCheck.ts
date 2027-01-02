import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { isLineAllowed } from '#rfc/rfcRuleMatcher.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './packageDiscovery.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const RULE_ID = 'RFC-001-DETERMINISTIC-MODULE-PLACEMENT';
const DOM_GLOBALS = new Set(['window', 'document', 'HTMLElement']);
const FORBIDDEN_IMPORT_RULES: ReadonlyArray<readonly [string, RegExp]> = [
  ['test-runner', /^(?:node:test|vitest(?:\/.*)?|jest|@jest\/.*|jest-.*|mocha|chai|ava|sinon|jsdom|happy-dom|@playwright\/test|@testing-library\/.*)$/],
  ['node:*', /^(?:node:.*|assert|buffer|child_process|crypto|events|fs|http|https|module|net|os|path|readline|stream|tls|url|util|vm|worker_threads|zlib)$/],
  ['CDP', /^(?:chrome-remote-interface|devtools-protocol|puppeteer(?:-core)?|playwright(?:-core)?|@playwright\/.*)$/],
  ['build-tool', /^(?:esbuild|vite|@vitejs\/.*|vite-.*|webpack|webpack-.*|rollup|rollup-.*|rolldown|tsup|unbuild|parcel|typescript|swc|@swc\/.*|@babel\/.*|tsx)(?:\/.*)?$/],
];

const classifyForbiddenImport = (spec: string): string | null => FORBIDDEN_IMPORT_RULES.find(([, re]) => re.test(spec))?.[0] ?? null;

const collectDeclaredBindings = (ts: typeof TsModule, sf: TsModule.SourceFile): ReadonlySet<string> => {
  const names = new Set<string>();
  const addBinding = (node: TsModule.BindingName): void => { if (ts.isIdentifier(node)) names.add(node.text); else for (const el of node.elements) if (ts.isBindingElement(el)) addBinding(el.name); };

  const visit = (node: TsModule.Node): void => {
    if (ts.isImportClause(node)) {
      if (node.name) names.add(node.name.text);
      if (node.namedBindings && ts.isNamespaceImport(node.namedBindings)) names.add(node.namedBindings.name.text);
      else if (node.namedBindings && ts.isNamedImports(node.namedBindings)) for (const el of node.namedBindings.elements) names.add(el.name.text);
    } else if (ts.isVariableDeclaration(node) || ts.isParameter(node)) addBinding(node.name);
    else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name) names.add(node.name.text);
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return names;
};

const isGlobalDomReference = (ts: typeof TsModule, node: TsModule.Identifier): boolean => {
  const p = node.parent;
  if (!p || (ts.isPropertyAccessExpression(p) && p.name === node) || (ts.isQualifiedName(p) && p.right === node)) return false;
  return !((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isMethodDeclaration(p)) && p.name === node);
};

const scanFileBoundaries = (ts: typeof TsModule, sf: TsModule.SourceFile, relPath: string, lines: readonly string[], checkImports: boolean, checkDom: boolean, scopeLabel: string): string[] => {
  const hits: string[] = [];
  const declared = checkDom ? collectDeclaredBindings(ts, sf) : new Set<string>();
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  const recordImport = (lit: TsModule.StringLiteralLike): void => {
    const category = classifyForbiddenImport(lit.text);
    const line = lineOf(lit);
    if (category && !isLineAllowed(RULE_ID, lines[line - 2])) hits.push(`${relPath}:${line}: forbidden ${category} import "${lit.text}" inside ${scopeLabel} package (${RULE_ID})`);
  };

  const visit = (node: TsModule.Node): void => {
    if (checkImports) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) recordImport(node.moduleSpecifier);
      else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require')) && node.arguments[0] && (ts.isStringLiteral(node.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(node.arguments[0]))) recordImport(node.arguments[0]);
    }
    if (checkDom && ts.isIdentifier(node) && DOM_GLOBALS.has(node.text) && !declared.has(node.text) && isGlobalDomReference(ts, node)) {
      const line = lineOf(node);
      if (!isLineAllowed(RULE_ID, lines[line - 2])) hits.push(`${relPath}:${line}: browser DOM global "${node.text}" is forbidden inside isomorphic-pure package (${RULE_ID})`);
    }
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};

/** Flags `node:*`/test/CDP/build imports in `prod-runtime`/`browser-dom` and DOM globals in `isomorphic-pure`. */
export const checkLifecycleBoundaries = (ts: typeof TsModule, rootDir: string, tsFiles: readonly string[], policy: ResolvedLintPlacementConfig, packages?: readonly PlacementPackageContext[]): PlacementCheckResult => {
  if (policy.mode === 'off' || !policy.checkLifecycleBoundaries) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const pkgList = packages ?? discoverPlacementPackages(resolvedRoot, policy);
  const hits: string[] = [];

  for (const filePath of tsFiles) {
    const absPath = path.resolve(resolvedRoot, filePath);
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    const base = path.basename(relPath);
    if (relPath.endsWith(DTS_EXTENSION) || base.endsWith('.config.ts') || isTestFileName(base) || /(?:^|\/)(?:__tests__|__fixtures__|tests)\//.test(relPath)) continue;

    const pkg = findOwningPlacementPackage(absPath, pkgList);
    if (isExemptPlacementPath(pkg ? path.relative(pkg.dir, absPath).replace(/\\/g, '/') : relPath, policy.exemptSubdirs)) continue;

    const lifecycle = pkg?.lifecycle ?? policy.lifecycle;
    const environment = pkg?.environment ?? policy.environment;
    const checkImports = lifecycle === 'prod-runtime' || environment === 'browser-dom';
    const checkDom = environment === 'isomorphic-pure';
    if (!checkImports && !checkDom) continue;

    const text = fs.readFileSync(absPath, 'utf8');
    hits.push(...scanFileBoundaries(ts, ts.createSourceFile(absPath, text, ts.ScriptTarget.Latest, true), relPath, text.split('\n'), checkImports, checkDom, [lifecycle, environment].filter(Boolean).join('/')));
  }
  return policy.mode === 'warn' ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
