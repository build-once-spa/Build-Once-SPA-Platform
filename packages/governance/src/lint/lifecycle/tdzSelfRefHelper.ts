import type * as TsModule from 'typescript';

/** Unwraps parentheses, type assertions, non-null assertions, and await expressions. */
export const unwrapInitializer = (ts: typeof TsModule, expr: TsModule.Expression): TsModule.Expression => {
  let cur = expr;

  while (
    ts.isParenthesizedExpression(cur) ||
    ts.isAsExpression(cur) ||
    ts.isTypeAssertionExpression(cur) ||
    ts.isNonNullExpression(cur) ||
    ts.isAwaitExpression(cur) ||
    (typeof ts.isSatisfiesExpression === 'function' && ts.isSatisfiesExpression(cur))
  ) {
    cur = cur.expression;
  }

  return cur;
};

const scopeShadowsName = (ts: typeof TsModule, node: TsModule.Node, name: string): boolean => {
  const hasParam = (params: readonly TsModule.ParameterDeclaration[]): boolean =>
    params.some((p) => ts.isIdentifier(p.name) && p.name.text === name);

  if (ts.isFunctionLike(node) && hasParam(node.parameters)) return true;

  if (ts.isCatchClause(node) && node.variableDeclaration && ts.isIdentifier(node.variableDeclaration.name)) {
    return node.variableDeclaration.name.text === name;
  }

  if (ts.isBlock(node)) {
    return node.statements.some(
      (stmt) =>
        (ts.isVariableStatement(stmt) &&
          stmt.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) ||
        (ts.isFunctionDeclaration(stmt) && stmt.name?.text === name),
    );
  }

  return false;
};

const isPropertyNameIdentifier = (ts: typeof TsModule, node: TsModule.Identifier): boolean => {
  const parent = node.parent;
  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isMethodDeclaration(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node)
  );
};

/** Returns true if `targetName` appears as a free variable reference inside `root`. */
export const hasFreeReference = (
  ts: typeof TsModule,
  root: TsModule.Node,
  targetName: string,
  allowInsideFunctions: boolean,
): boolean => {
  let found = false;

  const walk = (node: TsModule.Node): void => {
    if (found) return;
    if (ts.isTypeNode(node) || ts.isTypeQueryNode(node)) return;

    if (!allowInsideFunctions && (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node))) {
      return;
    }

    if (node !== root && scopeShadowsName(ts, node, targetName)) return;

    if (ts.isIdentifier(node) && node.text === targetName && !isPropertyNameIdentifier(ts, node)) {
      found = true;
      return;
    }

    ts.forEachChild(node, walk);
  };

  walk(root);
  return found;
};
