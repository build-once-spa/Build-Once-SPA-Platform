import type * as TsModule from 'typescript';
import { collectCommentRanges } from './readabilityAstHelpers.ts';
import { type AstTextEdit, collectThrowawayTupleEdit } from './codeFormatTupleEdit.ts';

export type { AstTextEdit };

const pushDelimitedExpansionEdits = (
  sf: TsModule.SourceFile,
  text: string,
  node: TsModule.Node,
  items: readonly TsModule.Node[],
  hasTrailingComma: boolean,
  edits: AstTextEdit[],
): void => {
  if (items.length === 0) return;
  edits.push({ start: node.getStart(sf) + 1, end: node.getStart(sf) + 1, newText: '\n' });

  for (let i = 0; i < items.length - 1; i += 1) {
    const curr = items[i];
    const next = items[i + 1];
    if (!curr || !next) continue;
    const commaOffset = text.slice(curr.getEnd(), next.getStart(sf)).indexOf(',');
    if (commaOffset >= 0) edits.push({
      start: curr.getEnd() + commaOffset + 1,
      end: curr.getEnd() + commaOffset + 1,
      newText: '\n',
    });
  }
  const last = items[items.length - 1];
  if (last) edits.push({
    start: last.getEnd(),
    end: node.getEnd() - 1,
    newText: hasTrailingComma ? '\n' : ',\n',
  });
};

const pushInlineJsDocEdits = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  edits: AstTextEdit[],
): void => {
  for (const range of collectCommentRanges(ts, sf, text)) {
    if (range.kind !== ts.SyntaxKind.MultiLineCommentTrivia) continue;

    const raw = text.slice(range.pos, range.end);
    if (!raw.startsWith('/**') || raw === '/**/') continue;

    const endPos = range.end;
    const lineEnd = text.indexOf('\n', endPos);
    const restOfLine = text.slice(endPos, lineEnd === -1 ? text.length : lineEnd);
    if (restOfLine.trim().length > 0 && !restOfLine.trim().startsWith('//')) {
      const wsLen = restOfLine.length - restOfLine.trimStart().length;
      edits.push({ start: endPos, end: endPos + wsLen, newText: '\n' });
    }
  }
};

const pushSiblingStatementEdits = (sf: TsModule.SourceFile, stmts: readonly TsModule.Statement[], edits: AstTextEdit[]): void => {
  for (let i = 1; i < stmts.length; i += 1) {
    const prev = stmts[i - 1];
    const curr = stmts[i];
    if (!prev || !curr) continue;

    const prevEndLine = sf.getLineAndCharacterOfPosition(prev.getEnd()).line;
    const currStartLine = sf.getLineAndCharacterOfPosition(curr.getStart(sf)).line;
    if (prevEndLine === currStartLine) {
      edits.push({ start: prev.getEnd(), end: curr.getStart(sf), newText: '\n' });
    }
  }
};

/** Collects safe AST expansion edits for anti-golf patterns before LanguageService formatting. */
export const collectAstExpansionEdits = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
): AstTextEdit[] => {
  const edits: AstTextEdit[] = [];
  const lines = text.split(/\r?\n/);

  pushInlineJsDocEdits(ts, sf, text, edits);
  pushSiblingStatementEdits(sf, sf.statements, edits);

  const visit = (node: TsModule.Node): void => {
    const startLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
    const endLine = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
    const lineLen = (lines[startLine] ?? '').length;

    if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) || ts.isModuleBlock(node)) {
      pushSiblingStatementEdits(sf, node.statements, edits);
    }

    if (ts.isVariableStatement(node)) {
      const tupleEdit = collectThrowawayTupleEdit(ts, sf, text, node);
      if (tupleEdit) {
        edits.push(tupleEdit);
        return;
      }
    } else if (ts.isTryStatement(node) && startLine === endLine) {
      const blocks = node.catchClause ? [node.tryBlock, node.catchClause.block] : [node.tryBlock];
      for (const blk of blocks) {
        edits.push({ start: blk.getStart(sf) + 1, end: blk.getStart(sf) + 1, newText: '\n' });
        edits.push({ start: blk.getEnd() - 1, end: blk.getEnd() - 1, newText: '\n' });
      }
    } else if (ts.isObjectLiteralExpression(node) && startLine === endLine && (node.properties.length >= 4 || (node.properties.length >= 3 && lineLen > 100))) {
      pushDelimitedExpansionEdits(sf, text, node, node.properties, node.properties.hasTrailingComma, edits);
    } else if (ts.isArrayLiteralExpression(node) && startLine === endLine && (node.elements.length >= 6 || (node.elements.length >= 4 && lineLen > 100))) {
      pushDelimitedExpansionEdits(sf, text, node, node.elements, node.elements.hasTrailingComma, edits);
    } else if (ts.isNamedImports(node) && startLine === endLine && node.elements.length >= 4 && lineLen > 100) {
      pushDelimitedExpansionEdits(sf, text, node, node.elements, node.elements.hasTrailingComma, edits);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return edits;
};
