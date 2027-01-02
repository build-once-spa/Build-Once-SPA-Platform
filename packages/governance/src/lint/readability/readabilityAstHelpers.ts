import type * as TsModule from 'typescript';

/** Returns true when a TypeScript statement carries an `export` modifier. */
export const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (!ts.canHaveModifiers(node)) return false;

  return Boolean(
    ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
  );
};

/** Returns true when a TypeScript node is immediately preceded by a JSDoc `/**` comment. */
export const hasLeadingJsDoc = (
  ts: typeof TsModule,
  text: string,
  node: TsModule.Node,
): boolean => {
  const ranges = ts.getLeadingCommentRanges(text, node.getFullStart());
  const last = ranges?.[ranges.length - 1];

  if (!last || last.kind !== ts.SyntaxKind.MultiLineCommentTrivia) return false;

  return text.slice(last.pos, last.end).startsWith('/**');
};

const isObjectLiteralConstInit = (
  ts: typeof TsModule,
  expr: TsModule.Expression | undefined,
): boolean => {
  if (!expr) return false;

  let current: TsModule.Expression = expr;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }

  if (ts.isObjectLiteralExpression(current)) return true;

  if (
    ts.isCallExpression(current) &&
    ts.isPropertyAccessExpression(current.expression) &&
    ts.isIdentifier(current.expression.expression) &&
    current.expression.expression.text === 'Object' &&
    current.expression.name.text === 'freeze' &&
    current.arguments[0] !== undefined
  ) {
    return isObjectLiteralConstInit(ts, current.arguments[0]);
  }

  return false;
};

/** Identifies exported interfaces, object-type aliases, and object-literal constants requiring JSDoc. */
export const isObjectContractStatement = (
  ts: typeof TsModule,
  stmt: TsModule.Statement,
): string | null => {
  if (!hasExportModifier(ts, stmt)) return null;
  if (ts.isInterfaceDeclaration(stmt)) return `interface ${stmt.name.text}`;
  if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
    return `type ${stmt.name.text}`;
  }

  if (ts.isVariableStatement(stmt)) {
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && isObjectLiteralConstInit(ts, decl.initializer)) {
        return `const ${decl.name.text}`;
      }
    }
  }

  return null;
};

/** Collects deduplicated parser-verified leading and trailing comment ranges from a SourceFile AST. */
export const collectCommentRanges = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
): TsModule.CommentRange[] => {
  const seen = new Set<string>();
  const comments: TsModule.CommentRange[] = [];

  const record = (ranges: readonly TsModule.CommentRange[] | undefined): void => {
    if (!ranges) return;
    for (const range of ranges) {
      const key = `${range.pos}:${range.end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      comments.push(range);
    }
  };

  const visit = (node: TsModule.Node): void => {
    record(ts.getLeadingCommentRanges(text, node.getFullStart()));
    record(ts.getTrailingCommentRanges(text, node.getEnd()));
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return comments;
};
