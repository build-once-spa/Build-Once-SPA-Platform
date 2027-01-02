import type * as TsModule from 'typescript';

const ERROR_CODE_NAME_RE = /ErrorCode/;
const HTTP_STATUS_PROP_RE = /^(?:status|statusCode|httpStatus)$/;
const HTTP_ERROR_STATUS_CODES = new Set([
  400, 401, 402, 403, 404, 405, 406, 408, 409, 410,
  412, 413, 415, 422, 423, 424, 428, 429, 451,
  500, 501, 502, 503, 504,
]);

/** Parsed source file input for coupled error-code registry checks. */
export interface ErrorCodeParsedFile {
  readonly relPath: string;
  readonly sf: TsModule.SourceFile;
}

const getLine = (sf: TsModule.SourceFile, node: TsModule.Node): number =>
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

const extractRecordKeyName = (ts: typeof TsModule, node: TsModule.TypeReferenceNode): string | null => {
  if (!ts.isIdentifier(node.typeName) || node.typeName.text !== 'Record') return null;
  const keyType = node.typeArguments?.[0];
  if (!keyType) return null;
  if (ts.isTypeReferenceNode(keyType) && ts.isIdentifier(keyType.typeName)) {
    return keyType.typeName.text;
  }
  return null;
};

const resolveNewErrorName = (ts: typeof TsModule, expr: TsModule.NewExpression): string | null => {
  if (ts.isIdentifier(expr.expression) && /Error$/.test(expr.expression.text)) {
    return expr.expression.text;
  }
  if (ts.isPropertyAccessExpression(expr.expression) && /Error$/.test(expr.expression.name.text)) {
    return expr.expression.name.text;
  }
  return null;
};

const unwrapExpr = (ts: typeof TsModule, expr: TsModule.Expression): TsModule.Expression => {
  let cur: TsModule.Expression = expr;
  while (ts.isAsExpression(cur) || ts.isSatisfiesExpression(cur) || ts.isParenthesizedExpression(cur)) {
    cur = cur.expression;
  }
  return cur;
};

const collectInlineHttpStatuses = (ts: typeof TsModule, expr: TsModule.NewExpression): number[] => {
  const found: number[] = [];
  for (const rawArg of expr.arguments ?? []) {
    const arg = unwrapExpr(ts, rawArg);
    if (ts.isNumericLiteral(arg)) {
      const code = Number(arg.text);
      if (HTTP_ERROR_STATUS_CODES.has(code)) found.push(code);
    } else if (ts.isObjectLiteralExpression(arg)) {
      for (const prop of arg.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const propName = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : '';
        if (!HTTP_STATUS_PROP_RE.test(propName)) continue;
        const init = unwrapExpr(ts, prop.initializer);
        if (ts.isNumericLiteral(init)) {
          const code = Number(init.text);
          if (HTTP_ERROR_STATUS_CODES.has(code)) found.push(code);
        }
      }
    }
  }
  return found;
};

/**
 * Flags unlinked `*ErrorCode*` families missing a `Readonly<Record<ErrorCode, ...>>`
 * descriptor registry and inline HTTP status literals in `throw new *Error(...)`.
 */
export const checkErrorCodeRegistries = (
  ts: typeof TsModule,
  files: readonly ErrorCodeParsedFile[],
): string[] => {
  const errorCodeDecls: Array<{ name: string; relPath: string; line: number }> = [];
  const registeredKeyTypes = new Set<string>();
  const hits: string[] = [];

  for (const file of files) {
    const visit = (node: TsModule.Node): void => {
      if ((ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node)) && ERROR_CODE_NAME_RE.test(node.name.text)) {
        errorCodeDecls.push({
          name: node.name.text,
          relPath: file.relPath,
          line: getLine(file.sf, node),
        });
      }

      if (ts.isTypeReferenceNode(node)) {
        const keyName = extractRecordKeyName(ts, node);
        if (keyName) registeredKeyTypes.add(keyName);
      }

      if (ts.isThrowStatement(node) && node.expression && ts.isNewExpression(node.expression)) {
        const errName = resolveNewErrorName(ts, node.expression);
        if (errName) {
          for (const status of collectInlineHttpStatuses(ts, node.expression)) {
            hits.push(
              `${file.relPath}:${getLine(file.sf, node)}: [coupled-error-registries] Inline HTTP status literal ${status} in "throw new ${errName}(...)"; derive status from a Readonly<Record<ErrorCode, ...>> descriptor registry.`,
            );
          }
        }
      }

      ts.forEachChild(node, visit);
    };

    visit(file.sf);
  }

  for (const decl of errorCodeDecls) {
    if (!registeredKeyTypes.has(decl.name)) {
      hits.push(
        `${decl.relPath}:${decl.line}: [coupled-error-registries] Unlinked error-code family "${decl.name}" is missing a Readonly<Record<${decl.name}, ...>> descriptor registry.`,
      );
    }
  }

  return hits;
};
