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

/** Returns true when `typeNode` is an indexed-access union derived from a frozen enum-object (`(typeof E)[keyof typeof E]`). */
export const isDerivedEnumUnionType = (ts: typeof TsModule, typeNode: TsModule.TypeNode): boolean => {
  if (!ts.isIndexedAccessTypeNode(typeNode)) return false;
  let objType = typeNode.objectType;
  if (ts.isParenthesizedTypeNode(objType)) objType = objType.type;
  if (!ts.isTypeQueryNode(objType) || !ts.isIdentifier(objType.exprName)) return false;

  const idx = typeNode.indexType;
  if (!ts.isTypeOperatorNode(idx) || idx.operator !== ts.SyntaxKind.KeyOfKeyword) return false;
  if (!ts.isTypeQueryNode(idx.type) || !ts.isIdentifier(idx.type.exprName)) return false;
  return objType.exprName.text === idx.type.exprName.text;
};

/** Returns true when `typeNode` is a union of 2+ string literal types. */
export const isClosedStringUnion = (ts: typeof TsModule, typeNode: TsModule.TypeNode): boolean => {
  let cur = typeNode;
  while (ts.isParenthesizedTypeNode(cur)) cur = cur.type;
  return (
    ts.isUnionTypeNode(cur) &&
    cur.types.length >= 2 &&
    cur.types.every((member) => isStringLiteralType(ts, member))
  );
};

const getMemberName = (ts: typeof TsModule, name: TsModule.PropertyName | TsModule.BindingName): string => {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return '<anonymous>';
};

/** Collects inline closed string-literal unions on property signatures and parameters under `root`. */
export const collectInlineClosedUnions = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  root: TsModule.Node,
): Array<{ readonly name: string; readonly line: number }> => {
  const found: Array<{ readonly name: string; readonly line: number }> = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isPropertySignature(node) && node.type && !isDerivedEnumUnionType(ts, node.type) && isClosedStringUnion(ts, node.type)) {
      found.push({ name: getMemberName(ts, node.name), line: getNodeLine(sf, node) });
    } else if (
      ts.isParameter(node) &&
      node.type &&
      !isDerivedEnumUnionType(ts, node.type) &&
      isClosedStringUnion(ts, node.type)
    ) {
      found.push({ name: getMemberName(ts, node.name), line: getNodeLine(sf, node) });
    }
    ts.forEachChild(node, visit);
  };

  visit(root);
  return found;
};
