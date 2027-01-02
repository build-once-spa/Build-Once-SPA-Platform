import type * as TsModule from 'typescript';
import { collectCommentRanges } from './readabilityAstHelpers.ts';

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

/** Classifies comment, string, template/regex, and inline JSDoc lines via parsed AST traversal. */
export const collectAntiGolfScannerContext = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
): AntiGolfScannerContext => {
  const codeLines = new Set<number>();
  const jsDocTokens: Array<{ startLine: number; endLine: number }> = [];
  const commentLines = new Set<number>();
  const exemptLiteralLines = new Set<number>();
  const stringLineCounts = new Map<number, number>();

  for (const range of collectCommentRanges(ts, sf, text)) {
    const startLine = sf.getLineAndCharacterOfPosition(range.pos).line;
    const endLine = sf.getLineAndCharacterOfPosition(Math.max(range.pos, range.end - 1)).line;
    for (let l = startLine; l <= endLine; l += 1) commentLines.add(l);
    const raw = text.slice(range.pos, range.end);
    if (range.kind === ts.SyntaxKind.MultiLineCommentTrivia && raw.startsWith('/**') && raw !== '/**/') {
      jsDocTokens.push({ startLine, endLine });
    }
  }

  const visit = (node: TsModule.Node): void => {
    if (ts.isJSDoc(node)) return;

    const children = node.getChildren(sf);
    if (children.length > 0) {
      for (const child of children) visit(child);
      return;
    }

    if (node.kind === ts.SyntaxKind.EndOfFileToken) return;

    const start = node.getStart(sf);
    const startLine = sf.getLineAndCharacterOfPosition(start).line;
    const endLine = sf.getLineAndCharacterOfPosition(Math.max(start, node.getEnd() - 1)).line;
    for (let l = startLine; l <= endLine; l += 1) codeLines.add(l);

    if (isExemptLiteralToken(ts, node.kind)) {
      for (let l = startLine; l <= endLine; l += 1) exemptLiteralLines.add(l);
    } else if (ts.isStringLiteral(node) && startLine === endLine) {
      stringLineCounts.set(startLine, (stringLineCounts.get(startLine) ?? 0) + 1);
    }
  };

  visit(sf);

  const inlineJsDocLines = jsDocTokens
    .filter((t) => codeLines.has(t.startLine) || codeLines.has(t.endLine))
    .map((t) => t.startLine + 1);

  const commentOnlyLines = new Set([...commentLines].filter((l) => !codeLines.has(l)));
  const singleStringLines = new Set(
    [...stringLineCounts.entries()].filter(([, count]) => count === 1).map(([l]) => l),
  );

  return {
    codeLines,
    commentOnlyLines,
    inlineJsDocLines,
    exemptLiteralLines,
    singleStringLines,
  };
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
