import type * as TsModule from 'typescript';

/** Scanner-collected line classifications for anti-golfing checks. */
interface AntiGolfScannerContext {
  readonly codeLines: ReadonlySet<number>;
  readonly commentOnlyLines: ReadonlySet<number>;
  readonly inlineJsDocLines: readonly number[];
  readonly exemptLiteralLines: ReadonlySet<number>;
  readonly singleStringLines: ReadonlySet<number>;
}

const isExemptLiteralToken = (ts: typeof TsModule, token: TsModule.SyntaxKind): boolean =>
  token === ts.SyntaxKind.NoSubstitutionTemplateLiteral
  || token === ts.SyntaxKind.TemplateHead
  || token === ts.SyntaxKind.TemplateMiddle
  || token === ts.SyntaxKind.TemplateTail
  || token === ts.SyntaxKind.RegularExpressionLiteral;

/** Scans tokens to classify comment, string, template/regex, and inline JSDoc lines. */
export const collectAntiGolfScannerContext = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
): AntiGolfScannerContext => {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);
  const codeLines = new Set<number>();
  const jsDocTokens: Array<{ startLine: number; endLine: number }> = [];
  const commentLines = new Set<number>();
  const exemptLiteralLines = new Set<number>();
  const stringLineCounts = new Map<number, number>();

  while (true) {
    const token = scanner.scan();
    if (token === ts.SyntaxKind.EndOfFileToken) break;
    if (token === ts.SyntaxKind.WhitespaceTrivia || token === ts.SyntaxKind.NewLineTrivia) continue;

    const startLine = sf.getLineAndCharacterOfPosition(scanner.getTokenPos()).line;
    const endLine = sf.getLineAndCharacterOfPosition(Math.max(scanner.getTokenPos(), scanner.getTextPos() - 1)).line;

    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
      for (let l = startLine; l <= endLine; l += 1) commentLines.add(l);
      const raw = scanner.getTokenText();
      if (token === ts.SyntaxKind.MultiLineCommentTrivia && raw.startsWith('/**') && raw !== '/**/') {
        jsDocTokens.push({ startLine, endLine });
      }
      continue;
    }

    for (let l = startLine; l <= endLine; l += 1) codeLines.add(l);
    if (isExemptLiteralToken(ts, token)) {
      for (let l = startLine; l <= endLine; l += 1) exemptLiteralLines.add(l);
    } else if (token === ts.SyntaxKind.StringLiteral && startLine === endLine) {
      stringLineCounts.set(startLine, (stringLineCounts.get(startLine) ?? 0) + 1);
    }
  }

  const inlineJsDocLines = jsDocTokens
    .filter((t) => codeLines.has(t.startLine) || codeLines.has(t.endLine))
    .map((t) => t.startLine + 1);

  const commentOnlyLines = new Set([...commentLines].filter((l) => !codeLines.has(l)));
  const singleStringLines = new Set(
    [...stringLineCounts.entries()].filter(([, count]) => count === 1).map(([l]) => l),
  );

  return { codeLines, commentOnlyLines, inlineJsDocLines, exemptLiteralLines, singleStringLines };
};

/** Collects identifiers bound to non-empty `as const` string literals in the same file. */
export const collectConstNonEmptyStrings = (ts: typeof TsModule, sf: TsModule.SourceFile): Set<string> => {
  const names = new Set<string>();

  const visit = (node: TsModule.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const init = ts.isAsExpression(node.initializer) ? node.initializer.expression : node.initializer;
      const isAsConst = ts.isAsExpression(node.initializer)
        && ts.isTypeReferenceNode(node.initializer.type)
        && ts.isIdentifier(node.initializer.type.typeName)
        && node.initializer.type.typeName.text === 'const';

      if (isAsConst && (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) && init.text.length > 0) {
        names.add(node.name.text);
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return names;
};
