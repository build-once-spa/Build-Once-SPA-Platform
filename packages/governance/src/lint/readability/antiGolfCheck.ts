import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import type * as TsModule from 'typescript';
import { collectAntiGolfScannerContext, collectConstNonEmptyStrings } from './antiGolfScanner.ts';
import type { AntiGolfConfig, AntiGolfRuleCode } from './types.ts';

const RULE_ID = 'RFC-001-LOSSLESS-MODULAR-DECOMPOSITION';

const pushHit = (
  hits: string[],
  rel: string,
  line: number,
  code: AntiGolfRuleCode,
  message: string,
): void => {
  hits.push(`${rel}:${line}: [${code}] ${message} (${RULE_ID})`);
};

const checkStatementsList = (
  sf: TsModule.SourceFile,
  stmts: readonly TsModule.Statement[],
  rel: string,
  hits: string[],
): void => {
  for (let i = 1; i < stmts.length; i += 1) {
    const prev = stmts[i - 1];
    const curr = stmts[i];
    if (!prev || !curr) continue;

    const prevStart = sf.getLineAndCharacterOfPosition(prev.getStart(sf)).line;
    const prevEnd = sf.getLineAndCharacterOfPosition(prev.getEnd()).line;
    const currStart = sf.getLineAndCharacterOfPosition(curr.getStart(sf)).line;
    if (prevStart === currStart || prevEnd === currStart) {
      pushHit(hits, rel, currStart + 1, 'MULTI_STMT_LINE', 'multiple sibling statements share a single line');
    }
  }
};

const checkNodeAntiGolf = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  node: TsModule.Node,
  lines: readonly string[],
  constStrings: ReadonlySet<string>,
  rel: string,
  hits: string[],
): void => {
  const startLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
  const endLine = sf.getLineAndCharacterOfPosition(node.getEnd()).line;
  const lineLen = (lines[startLine] ?? '').length;

  if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) || ts.isModuleBlock(node)) {
    checkStatementsList(sf, node.statements, rel, hits);
  }

  if (ts.isBlock(node) && startLine === endLine && node.statements.length >= 2) {
    pushHit(hits, rel, startLine + 1, 'CRAMPED_BLOCK_OR_LITERAL', `single-line block contains ${node.statements.length} statements`);
  }

  if (ts.isTryStatement(node) && startLine === endLine) {
    pushHit(hits, rel, startLine + 1, 'MULTI_STMT_LINE', 'single-line try/catch statement');
  }

  if (ts.isObjectLiteralExpression(node) && startLine === endLine && (node.properties.length >= 4 || (node.properties.length >= 3 && lineLen > 100))) {
    pushHit(hits, rel, startLine + 1, 'CRAMPED_BLOCK_OR_LITERAL', `single-line object literal with ${node.properties.length} properties`);
  }

  if (ts.isArrayLiteralExpression(node) && startLine === endLine && (node.elements.length >= 6 || (node.elements.length >= 4 && lineLen > 100))) {
    pushHit(hits, rel, startLine + 1, 'CRAMPED_BLOCK_OR_LITERAL', `single-line array literal with ${node.elements.length} elements`);
  }

  if (ts.isNamedImports(node) && startLine === endLine && node.elements.length >= 4 && lineLen > 100) {
    pushHit(hits, rel, startLine + 1, 'CRAMPED_BLOCK_OR_LITERAL', `single-line named imports with ${node.elements.length} specifiers exceeds 100 chars`);
  }

  if (ts.isVariableDeclaration(node) && ts.isArrayBindingPattern(node.name) && node.initializer && ts.isArrayLiteralExpression(node.initializer) && node.initializer.elements.length >= 2) {
    pushHit(hits, rel, startLine + 1, 'THROWAWAY_TUPLE_DESTRUCTURE', 'throwaway tuple destructuring of inline array literal');
  }

  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
    const lhs = node.left;
    const isNonEmptyStr = (ts.isStringLiteral(lhs) || ts.isNoSubstitutionTemplateLiteral(lhs)) && lhs.text.length > 0;
    const isConstStr = ts.isIdentifier(lhs) && constStrings.has(lhs.text);
    if (isNonEmptyStr || isConstStr) {
      pushHit(hits, rel, startLine + 1, 'DEAD_VOID_OR_TRUTHY_FALLBACK', 'truthy `||` fallback on non-empty string constant');
    }
  }
};

/** Runs deterministic Layer A anti-golfing AST checks on a TypeScript SourceFile. */
export const checkAntiGolf = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  rel: string,
  config?: AntiGolfConfig,
): string[] => {
  if (config?.mode === INVARIANT_RATCHET_MODE.OFF) return [];
  const maxLineLength = config?.maxLineLength ?? 140;
  const lines = text.split(/\r?\n/);
  const hits: string[] = [];
  const ctx = collectAntiGolfScannerContext(ts, sf, text);
  const constStrings = collectConstNonEmptyStrings(ts, sf);

  for (const line of ctx.inlineJsDocLines) {
    pushHit(hits, rel, line, 'MULTI_STMT_LINE', 'JSDoc comment shares a line with executable code');
  }

  if (maxLineLength > 0) {
    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i] ?? '';
      if (lineText.length <= maxLineLength) continue;
      if (ctx.commentOnlyLines.has(i) || ctx.exemptLiteralLines.has(i) || ctx.singleStringLines.has(i)) continue;
      if (/https?:\/\//.test(lineText)) continue;
      pushHit(hits, rel, i + 1, 'MAX_LINE_LENGTH', `line length ${lineText.length} exceeds ${maxLineLength} characters`);
    }
  }

  checkStatementsList(sf, sf.statements, rel, hits);
  for (const stmt of sf.statements) {
    if (ts.isExpressionStatement(stmt) && ts.isVoidExpression(stmt.expression) && ts.isIdentifier(stmt.expression.expression)) {
      const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
      pushHit(hits, rel, line, 'DEAD_VOID_OR_TRUTHY_FALLBACK', `dead top-level \`void ${stmt.expression.expression.text}\` statement`);
    }
  }

  const visit = (node: TsModule.Node): void => {
    checkNodeAntiGolf(ts, sf, node, lines, constStrings, rel, hits);
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
