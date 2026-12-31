import type * as TsModule from 'typescript';
import {
  getNodeLine,
  hasExportModifier,
  isFrozenEnumObjectInitializer,
  isStringLiteralType,
} from './astHelpers.ts';

/** Rule tag emitted for `require-closed-enum-guard` violations. */
export const REQUIRE_CLOSED_ENUM_GUARD_TAG = 'require-closed-enum-guard';

const isDerivedEnumUnionType = (ts: typeof TsModule, typeNode: TsModule.TypeNode): boolean => {
  if (!ts.isIndexedAccessTypeNode(typeNode)) return false;
  let objType = typeNode.objectType;
  if (ts.isParenthesizedTypeNode(objType)) objType = objType.type;
  if (!ts.isTypeQueryNode(objType) || !ts.isIdentifier(objType.exprName)) return false;

  const idx = typeNode.indexType;
  if (!ts.isTypeOperatorNode(idx) || idx.operator !== ts.SyntaxKind.KeyOfKeyword) return false;
  if (!ts.isTypeQueryNode(idx.type) || !ts.isIdentifier(idx.type.exprName)) return false;
  return objType.exprName.text === idx.type.exprName.text;
};

const isClosedStringUnion = (ts: typeof TsModule, typeNode: TsModule.TypeNode): boolean =>
  ts.isUnionTypeNode(typeNode) &&
  typeNode.types.length >= 2 &&
  typeNode.types.every((member) => isStringLiteralType(ts, member));

const isTypeGuardFunction = (ts: typeof TsModule, node: TsModule.Node): string | undefined => {
  if (ts.isFunctionDeclaration(node) && node.name && node.type && ts.isTypePredicateNode(node.type)) {
    return node.name.text;
  }
  if (
    ts.isVariableDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    node.initializer &&
    (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)) &&
    node.initializer.type &&
    ts.isTypePredicateNode(node.initializer.type)
  ) {
    return node.name.text;
  }
  return undefined;
};

/** Requires frozen `Object.freeze` enum-objects and `is<Domain>` runtime guards for closed domain unions. */
export const checkRequireClosedEnumGuard = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const hits: string[] = [];
  const frozenEnumNodes: Array<{ readonly name: string; readonly line: number }> = [];
  const nakedUnionNodes: Array<{ readonly name: string; readonly line: number }> = [];
  const guardNames = new Set<string>();

  for (const stmt of sf.statements) {
    if (ts.isTypeAliasDeclaration(stmt) && hasExportModifier(ts, stmt)) {
      if (!isDerivedEnumUnionType(ts, stmt.type) && isClosedStringUnion(ts, stmt.type)) {
        nakedUnionNodes.push({ name: stmt.name.text, line: getNodeLine(sf, stmt) });
      }
      continue;
    }

    if (ts.isFunctionDeclaration(stmt) && hasExportModifier(ts, stmt)) {
      const guardName = isTypeGuardFunction(ts, stmt);
      if (guardName && guardName.startsWith('is')) guardNames.add(guardName);
      continue;
    }

    if (ts.isVariableStatement(stmt) && hasExportModifier(ts, stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer && isFrozenEnumObjectInitializer(ts, decl.initializer)) {
          frozenEnumNodes.push({ name: decl.name.text, line: getNodeLine(sf, decl) });
        }
        const guardName = isTypeGuardFunction(ts, decl);
        if (guardName && guardName.startsWith('is')) guardNames.add(guardName);
      }
    }
  }

  for (const union of nakedUnionNodes) {
    if (frozenEnumNodes.length === 0 || guardNames.size === 0) {
      hits.push(
        `${relPath}:${union.line}: [${REQUIRE_CLOSED_ENUM_GUARD_TAG}] closed domain union "${union.name}" lacks a paired frozen Object.freeze enum-object and is<Domain> runtime guard`,
      );
    }
  }

  for (const frozen of frozenEnumNodes) {
    if (guardNames.size === 0) {
      hits.push(
        `${relPath}:${frozen.line}: [${REQUIRE_CLOSED_ENUM_GUARD_TAG}] frozen enum-object "${frozen.name}" lacks a paired is<Domain> runtime guard`,
      );
    }
  }

  return hits;
};
