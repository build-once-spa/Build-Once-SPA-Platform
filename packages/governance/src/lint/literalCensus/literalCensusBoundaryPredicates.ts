import type * as TsModule from 'typescript';

const UPPER_SNAKE_RE = /^[A-Z][A-Z0-9_]*$/;
const HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const TYPEOF_RESULTS = new Set(['string', 'number', 'boolean', 'object', 'undefined', 'function', 'symbol', 'bigint']);
const PRIMITIVE_STRINGS = new Set(['', ' ', '\n', '\r\n', '\t', '/', 'utf8', 'utf-8', ', ', 'true', 'false']);
const BUILTIN_HTML_TOKENS = new Set([
  'div', 'span', 'button', 'input', 'a', 'p', 'form', 'label', 'img', 'ul', 'li', 'select', 'option', 'textarea',
  'section', 'header', 'footer', 'main', 'nav', 'hidden',
]);
const DOM_CALLS = new Set([
  'querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName', 'getElementsByTagName',
  'closest', 'matches', 'createElement', 'createElementNS', 'getAttribute', 'setAttribute', 'removeAttribute',
  'hasAttribute', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'setProperty', 'define',
]);
const DOM_EVENTS = new Set([
  'click', 'dblclick', 'keydown', 'keyup', 'keypress', 'input', 'change', 'submit', 'focus', 'blur',
  'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'resize', 'scroll', 'load', 'DOMContentLoaded',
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

/** Returns true for §6.10 / §6.7.8 language primitives, built-in HTML/DOM tokens, or sentinel numbers `-1, 0, 1, 2`. */
export const isLanguagePrimitive = (ts: typeof TsModule, node: TsModule.Node, rawValue: string): boolean => {
  if (ts.isNumericLiteral(node)) {
    if (rawValue === '0' || rawValue === '1' || rawValue === '2') return true;
    return rawValue === '1' && Boolean(node.parent && ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken);
  }
  if (PRIMITIVE_STRINGS.has(rawValue) || BUILTIN_HTML_TOKENS.has(rawValue) || DOM_EVENTS.has(rawValue)) return true;
  if (rawValue === 'error') {
    const callName = getEnclosingCallName(ts, node);
    if (callName && (callName.includes('Listener') || callName === 'emit' || callName === 'on')) return true;
  }
  return TYPEOF_RESULTS.has(rawValue) && Boolean(node.parent && ts.isBinaryExpression(node.parent));
};

const hasHttpContextExpr = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (ts.isIdentifier(expr)) return /status|code|http/i.test(expr.text);
  if (ts.isPropertyAccessExpression(expr)) return /status|code|http/i.test(expr.name.text);
  return false;
};

/** Returns true for HTTP/API/URL/ARN/header transport literals and HTTP status codes `200..599` in HTTP contexts. */
export const isProtocolTransport = (ts: typeof TsModule, node: TsModule.Node, rawValue: string): boolean => {
  if (ts.isNumericLiteral(node)) {
    const code = Number(rawValue);
    if (!Number.isInteger(code) || code < 200 || code > 599) return false;

    const parent = node.parent;
    if (!parent) return false;
    if (ts.isPropertyAssignment(parent) && ts.isIdentifier(parent.name) && /status|code|http/i.test(parent.name.text)) return true;
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name) && /status|httpStatus/i.test(parent.name.text)) return true;

    if (ts.isBinaryExpression(parent) && (hasHttpContextExpr(ts, parent.left) || hasHttpContextExpr(ts, parent.right))) return true;
    if (ts.isNewExpression(parent)) {
      const ctor = ts.isIdentifier(parent.expression) ? parent.expression.text : ts.isPropertyAccessExpression(parent.expression) ? parent.expression.name.text : '';
      if (/Error$|Response$/i.test(ctor)) return true;
    }

    const callName = getEnclosingCallName(ts, node);
    return callName !== undefined && /status|code|error|respond|response|http|createGov(Success|Failure)|json|send/i.test(callName);
  }

  if (HTTP_METHODS.has(rawValue)) return true;
  if (/^(https?|wss?|mailto|file|data):\/\//i.test(rawValue) || /^arn:aws:/i.test(rawValue)) return true;
  if (/^(application|text|multipart|image|audio|video)\/[a-z0-9.+-]+/i.test(rawValue)) return true;
  if (/^(content-type|authorization|accept|cache-control|user-agent|x-[a-z0-9-]+)$/i.test(rawValue)) return true;

  return /^\/(api|v\d+|health|auth|oauth|graphql|assets)(\/|$)/i.test(rawValue);
};

/** Returns true for DOM selectors, custom-element tags, ARIA/data attributes, or DOM event names. */
export const isUiDomInteraction = (ts: typeof TsModule, node: TsModule.Node, rawValue: string): boolean => {
  if (ts.isNumericLiteral(node)) return false;

  const callName = getEnclosingCallName(ts, node);
  if (callName && (DOM_CALLS.has(callName) || callName === 'CustomEvent')) return true;
  if (DOM_EVENTS.has(rawValue) && callName && (callName.includes('Listener') || callName === 'emit' || callName === 'on')) return true;

  return /^(aria-|data-|sbc-)/.test(rawValue) || /^(\.|#)[a-zA-Z][\w-]*$/.test(rawValue) || /^--[a-z0-9-]+$/.test(rawValue);
};
