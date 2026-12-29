import type * as TsModule from 'typescript';

export const CATALOG_FILE_RE = /(?:Data|Styles)\.ts$/;

/** Classification result for top-level local bindings in a module. */
export interface LocalBindingSummary {
  readonly fnOrClass: ReadonlySet<string>;
  readonly runtime: ReadonlySet<string>;
}

const hasExportKeyword = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  return ts.canHaveModifiers(node) && Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
};

const unwrapExpr = (ts: typeof TsModule, expr: TsModule.Expression): TsModule.Expression => {
  let cur = expr;
  while (ts.isAsExpression(cur) || ts.isSatisfiesExpression(cur) || ts.isParenthesizedExpression(cur) || ts.isTypeAssertionExpression(cur)) {
    cur = cur.expression;
  }
  return cur;
};

const isFnOrClassExpr = (ts: typeof TsModule, expr: TsModule.Expression | undefined): boolean => {
  if (!expr) return false;
  const inner = unwrapExpr(ts, expr);
  return ts.isArrowFunction(inner) || ts.isFunctionExpression(inner) || ts.isClassExpression(inner);
};

const isPureStaticExpr = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  const inner = unwrapExpr(ts, expr);
  const { SyntaxKind: SK } = ts;
  if (
    ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner) || ts.isNumericLiteral(inner) ||
    ts.isBigIntLiteral(inner) || ts.isRegularExpressionLiteral(inner) ||
    inner.kind === SK.TrueKeyword || inner.kind === SK.FalseKeyword || inner.kind === SK.NullKeyword
  ) return true;

  if (ts.isPrefixUnaryExpression(inner)) return isPureStaticExpr(ts, inner.operand);
  if (ts.isBinaryExpression(inner)) return isPureStaticExpr(ts, inner.left) && isPureStaticExpr(ts, inner.right);
  if (ts.isTemplateExpression(inner)) return inner.templateSpans.every((s) => isPureStaticExpr(ts, s.expression));

  if (ts.isArrayLiteralExpression(inner)) {
    return inner.elements.every((el) => isPureStaticExpr(ts, ts.isSpreadElement(el) ? el.expression : el));
  }
  if (ts.isObjectLiteralExpression(inner)) {
    return inner.properties.every((p) =>
      ts.isPropertyAssignment(p) ? isPureStaticExpr(ts, p.initializer) : ts.isSpreadAssignment(p) && isPureStaticExpr(ts, p.expression),
    );
  }
  if (
    ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression) &&
    ts.isIdentifier(inner.expression.expression) && inner.expression.expression.text === 'Object' &&
    inner.expression.name.text === 'freeze' && inner.arguments[0] !== undefined
  ) return isPureStaticExpr(ts, inner.arguments[0]);

  return false;
};

/** Collects local function/class and runtime-computed variable bindings for export inspection. */
export const collectLocalBindings = (ts: typeof TsModule, sf: TsModule.SourceFile): LocalBindingSummary => {
  const fnOrClass = new Set<string>();
  const runtime = new Set<string>();

  for (const stmt of sf.statements) {
    if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) && stmt.name) fnOrClass.add(stmt.name.text);
    else if (ts.isVariableStatement(stmt)) {
      for (const d of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        if (isFnOrClassExpr(ts, d.initializer)) fnOrClass.add(d.name.text);
        else if (!isPureStaticExpr(ts, d.initializer)) runtime.add(d.name.text);
      }
    }
  }

  return { fnOrClass, runtime };
};

/** Returns true when a top-level statement exports executable or runtime-evaluated behavior. */
export const isBehavioralStatement = (
  ts: typeof TsModule,
  stmt: TsModule.Statement,
  isCatalog: boolean,
  locals: LocalBindingSummary,
): boolean => {
  if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) && hasExportKeyword(ts, stmt)) return true;

  if (ts.isVariableStatement(stmt) && hasExportKeyword(ts, stmt)) {
    return stmt.declarationList.declarations.some(
      (d) => isFnOrClassExpr(ts, d.initializer) || (!isCatalog && d.initializer !== undefined && !isPureStaticExpr(ts, d.initializer)),
    );
  }

  if (ts.isExportAssignment(stmt)) {
    if (isFnOrClassExpr(ts, stmt.expression)) return true;
    const inner = unwrapExpr(ts, stmt.expression);
    if (ts.isIdentifier(inner)) return locals.fnOrClass.has(inner.text) || (!isCatalog && locals.runtime.has(inner.text));
    return !isCatalog && !isPureStaticExpr(ts, stmt.expression);
  }
  if (ts.isExportDeclaration(stmt) && !stmt.isTypeOnly && !stmt.moduleSpecifier && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
    return stmt.exportClause.elements.some((el) => {
      if (el.isTypeOnly) return false;
      const localName = (el.propertyName ?? el.name).text;
      return locals.fnOrClass.has(localName) || (!isCatalog && locals.runtime.has(localName));
    });
  }
  return false;
};

/** Returns true when a SourceFile exports any non-type runtime symbol (constants, enums, values). */
export const hasRuntimeValueExport = (ts: typeof TsModule, sf: TsModule.SourceFile): boolean => {
  for (const stmt of sf.statements) {
    if (ts.isEnumDeclaration(stmt) && hasExportKeyword(ts, stmt)) return true;
    if (ts.isVariableStatement(stmt) && hasExportKeyword(ts, stmt)) return true;
    if (ts.isExportAssignment(stmt)) return true;
    if (ts.isExportDeclaration(stmt) && !stmt.isTypeOnly) {
      if (!stmt.exportClause) return true;
      if (ts.isNamedExports(stmt.exportClause) && stmt.exportClause.elements.some((el) => !el.isTypeOnly)) return true;
    }
  }
  return false;
};
