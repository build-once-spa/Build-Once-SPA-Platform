import type * as TsModule from 'typescript';
import { type AstTextEdit, collectAstExpansionEdits } from './codeFormatAst.ts';

const applyEdits = (text: string, edits: readonly AstTextEdit[]): string => {
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let result = text;
  let lastStart = result.length + 1;

  for (const edit of sorted) {
    if (edit.end > lastStart) continue;
    result = `${result.slice(0, edit.start)}${edit.newText}${result.slice(edit.end)}`;
    lastStart = edit.start;
  }

  return result;
};

const formatWithLanguageService = (
  ts: typeof TsModule,
  filePath: string,
  text: string,
): string => {
  const host: TsModule.LanguageServiceHost = {
    getScriptFileNames: () => [filePath],
    getScriptVersion: () => '1',
    getScriptSnapshot: (name) => (name === filePath ? ts.ScriptSnapshot.fromString(text) : undefined),
    getCurrentDirectory: () => '',
    getCompilationSettings: () => ({ target: ts.ScriptTarget.Latest }),
    getDefaultLibFileName: () => '',
    fileExists: (name) => name === filePath,
    readFile: (name) => (name === filePath ? text : undefined),
  };

  const service = ts.createLanguageService(host);
  const tsEdits = service.getFormattingEditsForDocument(filePath, {
    indentSize: 2,
    tabSize: 2,
    convertTabsToSpaces: true,
    newLineCharacter: '\n',
    indentStyle: ts.IndentStyle.Smart,
    insertSpaceAfterCommaDelimiter: true,
    insertSpaceAfterSemicolonInForStatements: true,
    insertSpaceBeforeAndAfterBinaryOperators: true,
    insertSpaceAfterKeywordsInControlFlowStatements: true,
    insertSpaceAfterOpeningAndBeforeClosingNonemptyBraces: true,
  });

  return applyEdits(
    text,
    tsEdits.map((e) => ({ start: e.span.start, end: e.span.start + e.span.length, newText: e.newText })),
  );
};

/** Formats TypeScript source using AST anti-golf expansions plus `ts.LanguageService` formatting. */
export const formatTypeScriptSource = (
  ts: typeof TsModule,
  filePath: string,
  text: string,
): string => {
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const expanded = applyEdits(text, collectAstExpansionEdits(ts, sf, text));
  return formatWithLanguageService(ts, filePath, expanded);
};
