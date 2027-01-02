import type * as TsModule from 'typescript';
import type { ModularLocMetric, ModularLocOptions } from './types.ts';

const collectLeadingImportExcludedLines = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  lines: readonly string[],
  excluded: Set<number>,
): void => {
  let firstImport: TsModule.ImportDeclaration | undefined;
  let lastImport: TsModule.ImportDeclaration | undefined;

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) break;
    if (!firstImport) firstImport = stmt;
    lastImport = stmt;
    const startLine = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line;
    const endLine = sf.getLineAndCharacterOfPosition(stmt.getEnd()).line;
    for (let line = startLine; line <= endLine; line += 1) excluded.add(line);
  }

  if (!firstImport || !lastImport) return;
  const blockStart = sf.getLineAndCharacterOfPosition(firstImport.getStart(sf)).line;
  const blockEnd = sf.getLineAndCharacterOfPosition(lastImport.getEnd()).line;
  for (let line = blockStart; line <= blockEnd; line += 1) {
    if ((lines[line] ?? '').trim() === '') excluded.add(line);
  }
};

const collectJsDocOnlyLines = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  lines: readonly string[],
  excluded: Set<number>,
): void => {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);
  const templateBraceDepths: number[] = [];
  let braceDepth = 0;

  while (true) {
    let token = scanner.scan();
    if (token === ts.SyntaxKind.EndOfFileToken) break;

    if (token === ts.SyntaxKind.TemplateHead) {
      templateBraceDepths.push(braceDepth);
      braceDepth += 1;
      continue;
    }
    if (token === ts.SyntaxKind.OpenBraceToken) {
      braceDepth += 1;
      continue;
    }

    if (token === ts.SyntaxKind.CloseBraceToken) {
      braceDepth = Math.max(0, braceDepth - 1);
      if (templateBraceDepths.length > 0 && templateBraceDepths[templateBraceDepths.length - 1] === braceDepth) {
        templateBraceDepths.pop();
        token = scanner.reScanTemplateToken(false);
        if (token === ts.SyntaxKind.TemplateMiddle) {
          templateBraceDepths.push(braceDepth);
          braceDepth += 1;
        }
      }

      continue;
    }

    if (token !== ts.SyntaxKind.MultiLineCommentTrivia) continue;
    const raw = scanner.getTokenText();
    if (!raw.startsWith('/**') || raw === '/**/') continue;

    const tokenStart = scanner.getTokenPos();
    const startPos = sf.getLineAndCharacterOfPosition(tokenStart);
    const endPos = sf.getLineAndCharacterOfPosition(Math.max(tokenStart, scanner.getTextPos() - 1));
    for (let line = startPos.line; line <= endPos.line; line += 1) {
      const lineText = lines[line] ?? '';
      const before = line === startPos.line ? lineText.slice(0, startPos.character) : '';
      const after = line === endPos.line ? lineText.slice(endPos.character + 1) : '';
      if (before.trim() === '' && after.trim() === '') excluded.add(line);
    }
  }
};

/** Counts LOC excluding contiguous leading import declarations and `/** ... *\/` JSDoc blocks. */
export const countModularLoc = (ts: typeof TsModule, sf: TsModule.SourceFile, text: string): number => {
  const lines = text.split(/\r?\n/);
  const excluded = new Set<number>();
  collectLeadingImportExcludedLines(ts, sf, lines, excluded);
  collectJsDocOnlyLines(ts, sf, text, lines, excluded);
  return Math.max(0, lines.length - excluded.size);
};

/** Counts formatting-invariant logical AST units (non-import statements, clauses, cramped literals). */
export const countLogicalAstLoc = (ts: typeof TsModule, sf: TsModule.SourceFile): number => {
  const lines = sf.text.split(/\r?\n/);
  let count = 0;

  const visit = (node: TsModule.Node): void => {
    if (ts.isIfStatement(node) && !ts.isBlock(node.thenStatement)) {
      count += 1;
      if (node.elseStatement) ts.forEachChild(node.elseStatement, visit);
      return;
    }
    if (ts.isStatement(node) && !ts.isImportDeclaration(node) && !ts.isBlock(node) && !ts.isEmptyStatement(node)) {
      count += 1;
    } else if (ts.isCatchClause(node)) {
      count += 1;
    } else if (ts.isObjectLiteralExpression(node)) {
      const startLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const endLine = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
      const lineLen = (lines[startLine] ?? '').length;
      if (startLine === endLine && lineLen > 120 && node.properties.length >= 4) count += Math.floor((node.properties.length - 1) / 2);
    } else if (ts.isArrayLiteralExpression(node)) {
      const startLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const endLine = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
      const lineLen = (lines[startLine] ?? '').length;
      if (startLine === endLine && lineLen > 120 && node.elements.length >= 6) count += Math.floor((node.elements.length - 1) / 2);
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return count;
};

/** Computes raw, modular, logical AST, and effective LOC for a TypeScript source file. */
export const computeFileLocMetric = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  options?: ModularLocOptions,
): ModularLocMetric => {
  const rawLoc = text.split(/\r?\n/).length;
  const modularLoc = countModularLoc(ts, sf, text);
  const logicalAstLoc = countLogicalAstLoc(ts, sf);
  const excludeImportsAndJsDoc = options?.excludeImportsAndJsDoc ?? true;
  const useFormattingInvariantLoc = options?.useFormattingInvariantLoc ?? true;
  const effectiveLoc = !excludeImportsAndJsDoc
    ? rawLoc
    : useFormattingInvariantLoc
      ? Math.max(modularLoc, logicalAstLoc)
      : modularLoc;

  return {
    rawLoc,
    modularLoc,
    logicalAstLoc,
    effectiveLoc,
  };
};
