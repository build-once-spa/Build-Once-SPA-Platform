import type * as TsModule from 'typescript';

const LOG_CALLS = new Set([
  'log',
  'warn',
  'error',
  'info',
  'debug',
  'trace',
  'assert',
  'write',
  'createGovFailure',
  'createGovSuccess',
]);
const DISCRIMINANT_KEYS = new Set([
  'type', 'kind', 'status', 'state', 'mode', 'tier', 'role', 'event', 'action', 'code', 'level', 'category', 'format', 'variant', 'method',
]);
const LOOKUP_CALLS = new Set([
  'get',
  'set',
  'has',
  'delete',
  'includes',
  'startsWith',
  'endsWith',
]);

const getEnclosingCallName = (ts: typeof TsModule, node: TsModule.Node): string | undefined => {
  const parent = node.parent;
  if (!parent || !ts.isCallExpression(parent) || !parent.arguments.some((arg) => arg === node)) {
    return undefined;
  }

  const callee = parent.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return undefined;
};

/** Returns true for inline equality checks, switch cases, element access keys, and discriminant properties. */
export const isUntypedDiscriminantOrKey = (ts: typeof TsModule, node: TsModule.Node, rawValue: string): boolean => {
  if (ts.isNumericLiteral(node) || rawValue.length === 0) return false;
  const parent = node.parent;
  if (!parent) return false;
  if (ts.isCaseClause(parent) && parent.expression === node) return true;
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return true;

  const isEqBinary = ts.isBinaryExpression(parent) && (
    parent.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
    parent.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
    parent.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ||
    parent.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsToken
  );
  if (isEqBinary) return true;

  if (ts.isPropertyAssignment(parent) && parent.initializer === node && ts.isIdentifier(parent.name) && DISCRIMINANT_KEYS.has(parent.name.text)) {
    return true;
  }
  const callName = getEnclosingCallName(ts, node);
  return callName !== undefined && LOOKUP_CALLS.has(callName);
};

/** Returns true for logging, error, assertion, or diagnostic prose strings. */
export const isDiagnosticLogMessage = (ts: typeof TsModule, node: TsModule.Node, rawValue: string): boolean => {
  if (ts.isNumericLiteral(node)) return false;

  const callName = getEnclosingCallName(ts, node);
  if (callName && LOG_CALLS.has(callName)) return true;

  const parent = node.parent;
  if (parent && ts.isNewExpression(parent) && ts.isIdentifier(parent.expression) && /Error$/.test(parent.expression.text)) return true;

  return rawValue.includes(' ') && rawValue.length >= 16;
};
