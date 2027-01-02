import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { DiscoveredFrozenEnum, DiscoveredUnion, ParsedSourceFile } from './types.ts';

/** Resolves the nearest enclosing package root containing `package.json`. */
export const resolvePackageRoot = (filePath: string, rootDir: string): string => {
  let cur = path.dirname(filePath);
  const resolvedRoot = path.resolve(rootDir);
  while (cur.startsWith(resolvedRoot)) {
    if (fs.existsSync(path.join(cur, PACKAGE_MANIFEST_FILENAME))) return cur;
    if (cur === resolvedRoot) break;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return resolvedRoot;
};

const extractStringLiteral = (ts: typeof TsModule, node: TsModule.Node): string | null => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
};

const extractClosedStringUnion = (ts: typeof TsModule, typeNode: TsModule.TypeNode): string[] | null => {
  if (!ts.isUnionTypeNode(typeNode) || typeNode.types.length < 2) return null;
  const literals: string[] = [];
  for (const member of typeNode.types) {
    if (!ts.isLiteralTypeNode(member)) return null;
    const lit = extractStringLiteral(ts, member.literal);
    if (lit === null) return null;
    literals.push(lit);
  }
  return literals;
};

const unwrapFrozenObjectLiteral = (
  ts: typeof TsModule,
  init: TsModule.Expression,
): TsModule.ObjectLiteralExpression | null => {
  let expr: TsModule.Expression = init;
  if (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object' &&
    expr.expression.name.text === 'freeze' &&
    expr.arguments.length === 1 &&
    expr.arguments[0]
  ) {
    expr = expr.arguments[0];
  } else if (!ts.isAsExpression(expr) && !ts.isTypeAssertionExpression(expr)) {
    return null;
  }

  if (ts.isAsExpression(expr) || ts.isTypeAssertionExpression(expr)) expr = expr.expression;
  return ts.isObjectLiteralExpression(expr) ? expr : null;
};

const extractEnumEntries = (
  ts: typeof TsModule,
  obj: TsModule.ObjectLiteralExpression,
): Map<string, string> | null => {
  const keyByValue = new Map<string, string>();
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) return null;
    const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
    const val = extractStringLiteral(ts, prop.initializer);
    if (!key || val === null) return null;
    keyByValue.set(val, key);
  }
  return keyByValue.size >= 2 ? keyByValue : null;
};

const extractDerivedObjName = (ts: typeof TsModule, typeNode: TsModule.TypeNode): string | null => {
  if (!ts.isIndexedAccessTypeNode(typeNode)) return null;
  let objType = typeNode.objectType;
  if (ts.isParenthesizedTypeNode(objType)) objType = objType.type;
  if (!ts.isTypeQueryNode(objType) || !ts.isIdentifier(objType.exprName)) return null;

  const idx = typeNode.indexType;
  if (!ts.isTypeOperatorNode(idx) || idx.operator !== ts.SyntaxKind.KeyOfKeyword) return null;
  if (!ts.isTypeQueryNode(idx.type) || !ts.isIdentifier(idx.type.exprName)) return null;
  return objType.exprName.text === idx.type.exprName.text ? objType.exprName.text : null;
};

const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  Boolean(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

/** Discovers exported closed-world string-literal unions and frozen enum-objects in a package. */
export const discoverPackageEnums = (
  ts: typeof TsModule,
  pkgFiles: readonly ParsedSourceFile[],
): { readonly unions: readonly DiscoveredUnion[]; readonly frozenEnums: readonly DiscoveredFrozenEnum[] } => {
  const unions: DiscoveredUnion[] = [];
  const rawFrozen: Array<{ packageRoot: string; objName: string; keyByValue: Map<string, string>; filePath: string }> = [];
  const derivedByObj = new Map<string, string[]>();

  for (const file of pkgFiles) {
    for (const stmt of file.sf.statements) {
      if (ts.isTypeAliasDeclaration(stmt)) {
        const derivedObj = extractDerivedObjName(ts, stmt.type);
        if (derivedObj) {
          const list = derivedByObj.get(derivedObj) ?? [];
          list.push(stmt.name.text);
          derivedByObj.set(derivedObj, list);
        } else if (hasExportModifier(ts, stmt)) {
          const literals = extractClosedStringUnion(ts, stmt.type);
          if (literals) {
            const { line } = file.sf.getLineAndCharacterOfPosition(stmt.getStart(file.sf));
            unions.push({
              packageRoot: file.packageRoot,
              typeName: stmt.name.text,
              literals,
              relPath: file.relPath,
              line: line + 1,
            });
          }
        }
      }
      if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
          const objLit = unwrapFrozenObjectLiteral(ts, decl.initializer);
          if (!objLit) continue;
          const keyByValue = extractEnumEntries(ts, objLit);
          if (keyByValue) rawFrozen.push({
            packageRoot: file.packageRoot,
            objName: decl.name.text,
            keyByValue,
            filePath: file.filePath,
          });
        }
      }
    }
  }

  const frozenEnums: DiscoveredFrozenEnum[] = rawFrozen.map((entry) => ({
    packageRoot: entry.packageRoot,
    objName: entry.objName,
    derivedTypeNames: derivedByObj.get(entry.objName) ?? [],
    values: [...entry.keyByValue.keys()],
    keyByValue: entry.keyByValue,
    filePath: entry.filePath,
  }));
  return { unions, frozenEnums };
};
