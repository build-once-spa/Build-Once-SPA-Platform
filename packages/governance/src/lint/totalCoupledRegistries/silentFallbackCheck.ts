import type * as TsModule from 'typescript';

const RESOLVER_FN_RE = /^(?:resolve|get|lookup)(?:[A-Z]\w*)?(?:Loader|Handler|View|Route|Command|Preset|Renderer|Executor|Entry|Registry)$/;
const FALLBACK_PROP_NAMES = new Set(['home', 'default', 'fallback']);

const resolveFunctionName = (ts: typeof TsModule, node: TsModule.FunctionLikeDeclaration): string | null => {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  if (ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  if (ts.isPropertyAssignment(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  return null;
};

const isFallbackPropertyChain = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (ts.isParenthesizedExpression(expr)) return isFallbackPropertyChain(ts, expr.expression);
  if (!ts.isPropertyAccessExpression(expr)) return false;
  return FALLBACK_PROP_NAMES.has(expr.name.text);
};

const isSilentFallbackReturnExpr = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (ts.isParenthesizedExpression(expr)) return isSilentFallbackReturnExpr(ts, expr.expression);

  if (isFallbackPropertyChain(ts, expr)) return true;

  if (ts.isBinaryExpression(expr)) {
    const op = expr.operatorToken.kind;
    if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken) {
      return isFallbackPropertyChain(ts, expr.right);
    }
  }

  if (ts.isConditionalExpression(expr)) {
    return isFallbackPropertyChain(ts, expr.whenTrue) || isFallbackPropertyChain(ts, expr.whenFalse);
  }

  return false;
};

/**
 * Flags closed-world registry resolvers (`resolveLoader`, `resolveHandler`, etc.) that
 * return a silent default fallback (`core.home`, `handlers.default`, etc.) instead of
 * throwing a typed `UnknownRegistryKeyError`.
 */
export const checkSilentFallbackResolvers = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const violations: string[] = [];

  const scanBody = (fnName: string, body: TsModule.ConciseBody): void => {
    if (!ts.isBlock(body)) {
      if (isSilentFallbackReturnExpr(ts, body)) {
        const { line } = sf.getLineAndCharacterOfPosition(body.getStart(sf));
        violations.push(
          `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Closed-world resolver "${fnName}" returns a silent default fallback ("${body.getText(sf)}") instead of throwing UnknownRegistryKeyError.`,
        );
      }
      return;
    }

    const visitStmt = (node: TsModule.Node): void => {
      if (ts.isFunctionLike(node)) return;
      if (ts.isReturnStatement(node) && node.expression && isSilentFallbackReturnExpr(ts, node.expression)) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        violations.push(
          `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Closed-world resolver "${fnName}" returns a silent default fallback ("${node.expression.getText(sf)}") instead of throwing UnknownRegistryKeyError.`,
        );
      }
      ts.forEachChild(node, visitStmt);
    };

    ts.forEachChild(body, visitStmt);
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
      const fnName = resolveFunctionName(ts, node);
      if (fnName && RESOLVER_FN_RE.test(fnName) && node.body) {
        scanBody(fnName, node.body);
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
};
