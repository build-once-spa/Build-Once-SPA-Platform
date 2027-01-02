import type * as TsModule from 'typescript';

const UPPER_SNAKE_RE = /^[A-Z][A-Z0-9_]*$/;

/** Returns the enclosing call expression identifier or property name if `node` is an argument. */
export const getEnclosingCallName = (ts: typeof TsModule, node: TsModule.Node): string | undefined => {
  const parent = node.parent;
  if (!parent || !ts.isCallExpression(parent) || !parent.arguments.some((arg) => arg === node)) {
    return undefined;
  }

  const callee = parent.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return undefined;
};

const isConstAssertion = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  ts.isAsExpression(node) &&
  ts.isTypeReferenceNode(node.type) &&
  ts.isIdentifier(node.type.typeName) &&
  node.type.typeName.text === 'const';

const isObjectFreezeArrayCall = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (
    !ts.isCallExpression(node) ||
    !ts.isPropertyAccessExpression(node.expression) ||
    !ts.isIdentifier(node.expression.expression) ||
    node.expression.expression.text !== 'Object' ||
    node.expression.name.text !== 'freeze'
  ) {
    return false;
  }
  const firstArg = node.arguments[0];
  return firstArg !== undefined && ts.isArrayLiteralExpression(firstArg);
};

const isDeclarativeConfigNode = (ts: typeof TsModule, node: TsModule.Node, isConfigFile: boolean): boolean =>
  isConfigFile &&
  (ts.isExportAssignment(node) ||
    (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'defineConfig'));

/** Returns true if `node` is a module specifier or type-level / SSOT constant literal. */
export const isStructuralOrSsot = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  const parent = node.parent;
  if (!parent) return false;
  if ((ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) && parent.moduleSpecifier === node) return true;
  if (ts.isExternalModuleReference(parent) && parent.expression === node) return true;

  if (ts.isCallExpression(parent) && (parent.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(parent.expression) && parent.expression.text === 'require'))) {
    return parent.arguments[0] === node;
  }
  if (ts.isLiteralTypeNode(parent) || ts.isEnumMember(parent)) return true;

  const isConfigFile = node.getSourceFile().fileName.endsWith('.config.ts');
  let cur: TsModule.Node | undefined = parent;
  while (cur) {
    if (ts.isTypeNode(cur) || isConstAssertion(ts, cur) || isObjectFreezeArrayCall(ts, cur) || isDeclarativeConfigNode(ts, cur, isConfigFile)) return true;
    if (ts.isVariableDeclaration(cur) && ts.isIdentifier(cur.name) && UPPER_SNAKE_RE.test(cur.name.text)) return true;
    if (ts.isFunctionLike(cur) || ts.isClassLike(cur) || ts.isSourceFile(cur)) break;
    cur = cur.parent;
  }
  return false;
};
