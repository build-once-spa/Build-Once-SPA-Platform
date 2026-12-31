import type * as TsModule from 'typescript';
import type { ParsedSourceFile } from './types.ts';

const MIN_DISPATCH_LITERALS = 3;

const getTargetExprKey = (ts: typeof TsModule, expr: TsModule.Expression): string | null => {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) {
    const base = getTargetExprKey(ts, expr.expression);
    return base ? `${base}.${expr.name.text}` : null;
  }
  return null;
};

const getStringLit = (ts: typeof TsModule, node: TsModule.Expression): string | null =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;

const collectConditionLiterals = (
  ts: typeof TsModule,
  expr: TsModule.Expression,
  byTarget: Map<string, Set<string>>,
): void => {
  if (ts.isParenthesizedExpression(expr)) {
    collectConditionLiterals(ts, expr.expression, byTarget);
    return;
  }
  if (ts.isBinaryExpression(expr)) {
    const kind = expr.operatorToken.kind;
    if (kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.AmpersandAmpersandToken) {
      collectConditionLiterals(ts, expr.left, byTarget);
      collectConditionLiterals(ts, expr.right, byTarget);
      return;
    }
    if (kind === ts.SyntaxKind.EqualsEqualsEqualsToken || kind === ts.SyntaxKind.EqualsEqualsToken) {
      const leftTarget = getTargetExprKey(ts, expr.left);
      const rightLit = getStringLit(ts, expr.right);
      if (leftTarget && rightLit !== null) {
        const set = byTarget.get(leftTarget) ?? new Set<string>();
        set.add(rightLit);
        byTarget.set(leftTarget, set);
      }

      const rightTarget = getTargetExprKey(ts, expr.right);
      const leftLit = getStringLit(ts, expr.left);
      if (rightTarget && leftLit !== null) {
        const set = byTarget.get(rightTarget) ?? new Set<string>();
        set.add(leftLit);
        byTarget.set(rightTarget, set);
      }
    }
  }
};

const checkIfElseChain = (
  ts: typeof TsModule,
  rootIf: TsModule.IfStatement,
  sf: TsModule.SourceFile,
  relPath: string,
  violations: string[],
): void => {
  const byTarget = new Map<string, Set<string>>();
  let cur: TsModule.Statement | undefined = rootIf;
  while (cur && ts.isIfStatement(cur)) {
    collectConditionLiterals(ts, cur.expression, byTarget);
    cur = cur.elseStatement;
  }

  const { line } = sf.getLineAndCharacterOfPosition(rootIf.getStart(sf));
  for (const [target, literals] of byTarget.entries()) {
    if (literals.size >= MIN_DISPATCH_LITERALS) {
      violations.push(
        `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Loose-string dispatch chain on "${target}" compares ${literals.size} distinct raw string literals; use a frozen enum-object.`,
      );
    }
  }
};

const checkSwitchNode = (
  ts: typeof TsModule,
  sw: TsModule.SwitchStatement,
  sf: TsModule.SourceFile,
  relPath: string,
  violations: string[],
): void => {
  const target = getTargetExprKey(ts, sw.expression);
  if (!target) return;
  const literals = new Set<string>();
  for (const clause of sw.caseBlock.clauses) {
    if (!ts.isCaseClause(clause)) continue;
    const lit = getStringLit(ts, clause.expression);
    if (lit !== null) literals.add(lit);
  }

  if (literals.size >= MIN_DISPATCH_LITERALS) {
    const { line } = sf.getLineAndCharacterOfPosition(sw.getStart(sf));
    violations.push(
      `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Loose-string switch on "${target}" compares ${literals.size} distinct raw string literals; use a frozen enum-object.`,
    );
  }
};

/** Flags `if/else-if` chains or `switch` statements comparing one identifier against `>= 3` raw string literals (Check 4). */
export const checkLooseStringDispatch = (
  ts: typeof TsModule,
  pkgFiles: readonly ParsedSourceFile[],
): string[] => {
  const violations: string[] = [];
  for (const file of pkgFiles) {
    const visit = (node: TsModule.Node): void => {
      if (ts.isIfStatement(node)) {
        const isElseIf = Boolean(node.parent && ts.isIfStatement(node.parent) && node.parent.elseStatement === node);
        if (!isElseIf) checkIfElseChain(ts, node, file.sf, file.relPath, violations);
      } else if (ts.isSwitchStatement(node)) {
        checkSwitchNode(ts, node, file.sf, file.relPath, violations);
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }
  return violations;
};
