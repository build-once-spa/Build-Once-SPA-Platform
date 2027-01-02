import type * as TsModule from 'typescript';
import type { ParsedSourceFile } from './types.ts';

interface LiteralOccurrence { readonly relPath: string; readonly line: number }

const CFG = Object.freeze({
  RULE_ID: 'RFC-001-TOTAL-COUPLED-REGISTRIES',
  OBSERVED_ATTRS: 'observedAttributes',
  ATTR_CALLBACK: 'attributeChangedCallback',
  CUSTOM_EVENT: 'CustomEvent',
  MIN_REPEATS: 2,
} as const);

const ATTR_METHODS: ReadonlySet<string> = new Set(Object.freeze([
  'getAttribute',
  'setAttribute',
  'removeAttribute',
  'hasAttribute',
] as const));
const EVENT_METHODS: ReadonlySet<string> = new Set(Object.freeze(['addEventListener', 'removeEventListener'] as const));

const getStr = (ts: typeof TsModule, node: TsModule.Node | undefined): string | null =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;

const getLine = (sf: TsModule.SourceFile, node: TsModule.Node): number => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

const collectObservedAttrs = (ts: typeof TsModule, sf: TsModule.SourceFile): Set<string> => {
  const observed = new Set<string>();

  const extract = (root: TsModule.Node): void => {
    if (ts.isArrayLiteralExpression(root)) {
      for (const el of root.elements) {
        const lit = getStr(ts, el);
        if (lit !== null) observed.add(lit);
      }
    }
    ts.forEachChild(root, extract);
  };

  const visit = (node: TsModule.Node): void => {
    const isStatic = Boolean((ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined)?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword));
    if (isStatic && (ts.isPropertyDeclaration(node) || ts.isGetAccessorDeclaration(node)) && ts.isIdentifier(node.name) && node.name.text === CFG.OBSERVED_ATTRS) {
      if (ts.isPropertyDeclaration(node) && node.initializer) extract(node.initializer);
      if (ts.isGetAccessorDeclaration(node) && node.body) extract(node.body);
      return;
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return observed;
};

const checkFileAttrs = (ts: typeof TsModule, file: ParsedSourceFile, observed: ReadonlySet<string>, violations: string[]): void => {
  if (observed.size === 0) return;
  const hit = (node: TsModule.Node, lit: string, ctx: string): void => {
    violations.push(`${file.relPath}:${getLine(file.sf, node)}: [${CFG.RULE_ID}] Duplicated observedAttributes literal '${lit}' in ${ctx}; extract a shared frozen attribute map.`);
  };
  const eqKinds = [
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
  ];

  const visit = (node: TsModule.Node, inCb: boolean): void => {
    if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === CFG.ATTR_CALLBACK) {
      ts.forEachChild(node, (c) => visit(c, true));
      return;
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ATTR_METHODS.has(node.expression.name.text)) {
      const lit = getStr(ts, node.arguments[0]);
      if (lit !== null && observed.has(lit)) hit(node, lit, `${node.expression.name.text}()`);
    }

    if (inCb && ts.isBinaryExpression(node) && eqKinds.includes(node.operatorToken.kind)) {
      for (const side of [node.left, node.right]) {
        const lit = getStr(ts, side);
        if (lit !== null && observed.has(lit)) hit(side, lit, `${CFG.ATTR_CALLBACK}()`);
      }
    } else if (inCb && ts.isCaseClause(node)) {
      const lit = getStr(ts, node.expression);
      if (lit !== null && observed.has(lit)) hit(node, lit, `${CFG.ATTR_CALLBACK}()`);
    }

    ts.forEachChild(node, (c) => visit(c, inCb));
  };

  visit(file.sf, false);
};

const collectFileEvents = (ts: typeof TsModule, file: ParsedSourceFile, byLit: Map<string, LiteralOccurrence[]>): void => {
  const record = (node: TsModule.Node, lit: string): void => {
    const list = byLit.get(lit) ?? [];
    list.push({ relPath: file.relPath, line: getLine(file.sf, node) });
    byLit.set(lit, list);
  };

  const visit = (node: TsModule.Node, inFreeze: boolean): void => {
    const isFreeze = ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Object' && node.expression.name.text === 'freeze';
    if (isFreeze) {
      ts.forEachChild(node, (c) => visit(c, true));
      return;
    }

    if (!inFreeze) {
      if (ts.isNewExpression(node) && ((ts.isIdentifier(node.expression) && node.expression.text === CFG.CUSTOM_EVENT) || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === CFG.CUSTOM_EVENT))) {
        const lit = getStr(ts, node.arguments?.[0]);
        if (lit !== null) record(node, lit);
      } else if (ts.isCallExpression(node)) {
        const fn = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : ts.isIdentifier(node.expression) ? node.expression.text : null;
        if (fn && EVENT_METHODS.has(fn)) {
          const lit = getStr(ts, node.arguments[0]);
          if (lit !== null && (lit.includes('-') || lit.includes(':'))) record(node, lit);
        }
      }
    }

    ts.forEachChild(node, (c) => visit(c, inFreeze));
  };

  visit(file.sf, false);
};

/** Flags duplicated `observedAttributes` and custom event protocol literals within a package. */
export const checkDuplicatedProtocolLiterals = (ts: typeof TsModule, pkgFiles: readonly ParsedSourceFile[]): string[] => {
  const violations: string[] = [];
  const byLit = new Map<string, LiteralOccurrence[]>();

  for (const file of pkgFiles) {
    checkFileAttrs(ts, file, collectObservedAttrs(ts, file.sf), violations);
    collectFileEvents(ts, file, byLit);
  }

  for (const [lit, list] of byLit.entries()) {
    const first = list[0];
    if (list.length < CFG.MIN_REPEATS || !first) continue;
    for (let i = 1; i < list.length; i++) {
      const dup = list[i];
      if (dup) violations.push(`${dup.relPath}:${dup.line}: [${CFG.RULE_ID}] Duplicated custom event literal '${lit}' (first seen at ${first.relPath}:${first.line}); extract a shared frozen event constant.`);
    }
  }

  return violations;
};
