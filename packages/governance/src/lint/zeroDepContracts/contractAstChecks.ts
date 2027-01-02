import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';

const RULE_TAG = 'RFC-001-ZERO-DEP-SHARED-CONTRACTS';
const FORBIDDEN_DOM_GLOBALS: ReadonlySet<string> = new Set([
  'window', 'document', 'HTMLElement', 'navigator', 'CustomElementRegistry',
]);

const isExcludedSourceFile = (relToPkg: string): boolean =>
  relToPkg.includes('__tests__/') || relToPkg.endsWith('.test.ts') || relToPkg.endsWith(DTS_EXTENSION) || !relToPkg.endsWith('.ts');

/** Collects TypeScript source files under `src/` for a contract package, excluding tests and `.d.ts` files. */
export const collectContractSourceFiles = (pkgDir: string): readonly string[] => {
  const srcDir = path.join(pkgDir, 'src');
  if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) return [];

  const results: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }

      const rel = path.relative(pkgDir, full).replace(/\\/g, '/');
      if (!isExcludedSourceFile(rel)) results.push(full);
    }
  };

  walk(srcDir);
  return results;
};

const isRelativeSpecifier = (spec: string): boolean => spec.startsWith('./') || spec.startsWith('../');

const isTypeOnlyImportClause = (ts: typeof TsModule, clause: TsModule.ImportClause | undefined): boolean => {
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (clause.name || !clause.namedBindings || !ts.isNamedImports(clause.namedBindings)) return false;
  return clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((el) => el.isTypeOnly);
};

const isPureObjectFreezeCall = (ts: typeof TsModule, node: TsModule.Node): node is TsModule.CallExpression =>
  ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
  ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Object' &&
  node.expression.name.text === 'freeze' && node.arguments.length === 1;

const containsCallOrNew = (ts: typeof TsModule, root: TsModule.Node): boolean => {
  let found = false;

  const visit = (node: TsModule.Node): void => {
    if (found) return;
    if (isPureObjectFreezeCall(ts, node)) {
      if (node.arguments[0]) visit(node.arguments[0]);
      return;
    }

    if (ts.isCallExpression(node) || ts.isNewExpression(node)) found = true;
    else ts.forEachChild(node, visit);
  };

  visit(root);
  return found;
};

const isNonReferenceIdentifier = (ts: typeof TsModule, node: TsModule.Identifier): boolean => {
  const parent = node.parent;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return true;
  if (ts.isPropertyAssignment(parent) && parent.name === node) return true;

  if (ts.isPropertySignature(parent) && parent.name === node) return true;
  if (ts.isMethodSignature(parent) && parent.name === node) return true;
  return ts.isImportSpecifier(parent) && (parent.name === node || parent.propertyName === node);
};

const checkImportOrExportStmt = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  stmt: TsModule.Statement,
  relPath: string,
): string | undefined => {
  const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
  if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
    const spec = stmt.moduleSpecifier.text;
    if (!isRelativeSpecifier(spec) && !isTypeOnlyImportClause(ts, stmt.importClause)) {
      return `${relPath}:${line}: non-type import "${spec}" is forbidden in Wave-0 contract package (${RULE_TAG})`;
    }
  }

  if (ts.isExportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
    const spec = stmt.moduleSpecifier.text;
    if (!isRelativeSpecifier(spec) && !stmt.isTypeOnly) {
      return `${relPath}:${line}: non-type re-export "${spec}" is forbidden in Wave-0 contract package (${RULE_TAG})`;
    }
  }
  return undefined;
};

const checkTopLevelStatement = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  stmt: TsModule.Statement,
  relPath: string,
): string | undefined => {
  const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
  if (ts.isExpressionStatement(stmt) && containsCallOrNew(ts, stmt.expression)) {
    return `${relPath}:${line}: top-level call/constructor expression is forbidden in Wave-0 contract package (${RULE_TAG})`;
  }
  if (ts.isVariableStatement(stmt) && stmt.declarationList.declarations.some((d) => d.initializer && containsCallOrNew(ts, d.initializer))) {
    return `${relPath}:${line}: top-level call/constructor initializer is forbidden in Wave-0 contract package (${RULE_TAG})`;
  }
  if (ts.isExportAssignment(stmt) && containsCallOrNew(ts, stmt.expression)) {
    return `${relPath}:${line}: top-level call/constructor export is forbidden in Wave-0 contract package (${RULE_TAG})`;
  }
  return undefined;
};

/** Checks AST invariants on a single Wave-0 contract package TypeScript source file. */
export const checkContractSourceAst = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): readonly string[] => {
  const hits: string[] = [];
  for (const stmt of sf.statements) {
    const importHit = checkImportOrExportStmt(ts, sf, stmt, relPath);
    if (importHit) hits.push(importHit);
    const topLevelHit = checkTopLevelStatement(ts, sf, stmt, relPath);
    if (topLevelHit) hits.push(topLevelHit);
  }

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      hits.push(`${relPath}:${line}: runtime class declaration is forbidden in Wave-0 contract package (${RULE_TAG})`);
    } else if (ts.isIdentifier(node) && FORBIDDEN_DOM_GLOBALS.has(node.text) && !isNonReferenceIdentifier(ts, node)) {
      hits.push(`${relPath}:${line}: DOM/WebIDL global "${node.text}" is forbidden in Wave-0 contract package (${RULE_TAG})`);
    } else if (
      ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && !isRelativeSpecifier(node.arguments[0].text)
    ) {
      hits.push(`${relPath}:${line}: runtime dynamic import("${node.arguments[0].text}") is forbidden in Wave-0 contract package (${RULE_TAG})`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return hits;
};
