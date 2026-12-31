import type * as TsModule from 'typescript';

/** Returns true when a declaration carries an explicit `export` modifier. */
export const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  Boolean(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

/** Returns the 1-based source line number for an AST node. */
export const getNodeLine = (sf: TsModule.SourceFile, node: TsModule.Node): number =>
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

/** Returns true when `node` is a string literal type node (`'a'`). */
export const isStringLiteralType = (ts: typeof TsModule, node: TsModule.TypeNode): boolean =>
  ts.isLiteralTypeNode(node) && (ts.isStringLiteral(node.literal) || ts.isNoSubstitutionTemplateLiteral(node.literal));

/** Returns true when `node` is a frozen `Object.freeze({ ... })` literal object with 2+ string values. */
export const isFrozenEnumObjectInitializer = (ts: typeof TsModule, init: TsModule.Expression): boolean => {
  if (
    !ts.isCallExpression(init) ||
    !ts.isPropertyAccessExpression(init.expression) ||
    !ts.isIdentifier(init.expression.expression) ||
    init.expression.expression.text !== 'Object' ||
    init.expression.name.text !== 'freeze' ||
    init.arguments.length !== 1 ||
    !init.arguments[0]
  ) {
    return false;
  }

  let inner: TsModule.Expression = init.arguments[0];
  if (ts.isAsExpression(inner) || ts.isTypeAssertionExpression(inner)) inner = inner.expression;
  if (!ts.isObjectLiteralExpression(inner) || inner.properties.length < 2) return false;

  return inner.properties.every(
    (prop) =>
      ts.isPropertyAssignment(prop) &&
      (ts.isStringLiteral(prop.initializer) || ts.isNoSubstitutionTemplateLiteral(prop.initializer)),
  );
};
