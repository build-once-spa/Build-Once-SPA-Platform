import type * as TsModule from 'typescript';

/** Character-offset replacement edit produced by AST anti-golf expansion. */
export interface AstTextEdit {
  readonly start: number;
  readonly end: number;
  readonly newText: string;
}

const resolveTupleTypeTexts = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  typeNode: TsModule.TypeNode | undefined,
  elementCount: number,
): string[] | undefined | null => {
  if (!typeNode) return undefined;
  if (!ts.isTupleTypeNode(typeNode) || typeNode.elements.length !== elementCount) return null;

  const resolved: string[] = [];
  for (const typeEl of typeNode.elements) {
    if (ts.isNamedTupleMember(typeEl) || ts.isRestTypeNode(typeEl) || ts.isOptionalTypeNode(typeEl)) {
      return null;
    }
    resolved.push(typeEl.getText(sf));
  }

  return resolved;
};

/** Collects an expansion edit for a single-line throwaway tuple destructure, preserving plain tuple types. */
export const collectThrowawayTupleEdit = (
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

  const typeTexts = resolveTupleTypeTexts(ts, sf, decl.type, elements.length);
  if (typeTexts === null) return undefined;

  const pairs: Array<{ name: string; typeText: string | undefined; value: string }> = [];
  for (let idx = 0; idx < elements.length; idx += 1) {
    const el = elements[idx];
    const val = values[idx];
    if (!el || !val || !ts.isBindingElement(el) || el.dotDotDotToken || el.propertyName || !ts.isIdentifier(el.name) || el.initializer) {
      return undefined;
    }
    if (ts.isSpreadElement(val) || ts.isOmittedExpression(val)) return undefined;
    pairs.push({ name: el.name.text, typeText: typeTexts?.[idx], value: val.getText(sf) });
  }

  const isExport = Boolean(ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
  const flags = stmt.declarationList.flags;
  const kw = (flags & ts.NodeFlags.Const) !== 0 ? 'const' : (flags & ts.NodeFlags.Let) !== 0 ? 'let' : 'var';
  const prefix = isExport ? `export ${kw}` : kw;
  const lines = pairs.map((pair) =>
    pair.typeText ? `${prefix} ${pair.name}: ${pair.typeText} = ${pair.value};` : `${prefix} ${pair.name} = ${pair.value};`,
  );

  const start = stmt.getStart(sf);
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const indent = text.slice(lineStart, start).match(/^[ \t]*/)?.[0] ?? '';
  return { start, end: stmt.getEnd(), newText: lines.join(`\n${indent}`) };
};
