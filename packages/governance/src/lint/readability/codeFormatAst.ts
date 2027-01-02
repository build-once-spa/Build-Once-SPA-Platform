import type * as TsModule from 'typescript';

/** Character-offset replacement edit produced by AST anti-golf expansion. */
export interface AstTextEdit {
  readonly start: number;
  readonly end: number;
  readonly newText: string;
}

const collectThrowawayTupleEdit = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  stmt: TsModule.VariableStatement,
): AstTextEdit | undefined => {
  if (stmt.declarationList.declarations.length !== 1) return undefined;
  const decl = stmt.declarationList.declarations[0];
  if (!decl || !ts.isArrayBindingPattern(decl.name) || !decl.initializer || !ts.isArrayLiteralExpression(decl.initializer)) {
    return undefined;
  }

  const elements = decl.name.elements;
  const values = decl.initializer.elements;
  if (elements.length < 2 || elements.length !== values.length) return undefined;

  const pairs: Array<{ name: string; value: string }> = [];
  for (let idx = 0; idx < elements.length; idx += 1) {
    const el = elements[idx];
    const val = values[idx];
    if (!el || !val || !ts.isBindingElement(el) || el.dotDotDotToken || el.propertyName || !ts.isIdentifier(el.name) || el.initializer) {
      return undefined;
    }
    if (ts.isSpreadElement(val) || ts.isOmittedExpression(val)) return undefined;
    pairs.push({ name: el.name.text, value: val.getText(sf) });
  }

  const isExport = Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
  const flags = stmt.declarationList.flags;
  const kw = (flags & ts.NodeFlags.Const) !== 0 ? 'const' : (flags & ts.NodeFlags.Let) !== 0 ? 'let' : 'var';
  const prefix = isExport ? `export ${kw}` : kw;
  const lines = pairs.map((pair) => `${prefix} ${pair.name} = ${pair.value};`);

  const start = stmt.getStart(sf);
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const indent = text.slice(lineStart, start).match(/^[ \t]*/)?.[0] ?? '';
  return { start, end: stmt.getEnd(), newText: lines.join(`\n${indent}`) };
};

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
    if (commaOffset >= 0) edits.push({ start: curr.getEnd() + commaOffset + 1, end: curr.getEnd() + commaOffset + 1, newText: '\n' });
  }
  const last = items[items.length - 1];
  if (last) edits.push({ start: last.getEnd(), end: node.getEnd() - 1, newText: hasTrailingComma ? '\n' : ',\n' });
};

const pushInlineJsDocEdits = (ts: typeof TsModule, text: string, edits: AstTextEdit[]): void => {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);

  while (true) {
    const token = scanner.scan();
    if (token === ts.SyntaxKind.EndOfFileToken) break;
    if (token !== ts.SyntaxKind.MultiLineCommentTrivia) continue;

    const raw = scanner.getTokenText();
    if (!raw.startsWith('/**') || raw === '/**/') continue;

    const endPos = scanner.getTextPos();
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

  pushInlineJsDocEdits(ts, text, edits);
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
      if (tupleEdit) edits.push(tupleEdit);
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
