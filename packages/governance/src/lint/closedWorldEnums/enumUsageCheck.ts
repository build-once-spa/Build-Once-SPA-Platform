import type * as TsModule from 'typescript';
import type { DiscoveredFrozenEnum, DiscoveredUnion, ParsedSourceFile } from './types.ts';

const sameValueSet = (a: readonly string[], b: readonly string[]): boolean => {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((v) => setB.has(v));
};

const isEqOperator = (ts: typeof TsModule, kind: TsModule.SyntaxKind): boolean =>
  kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
  kind === ts.SyntaxKind.EqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsToken;

const getLiteralText = (ts: typeof TsModule, node: TsModule.Node): string | null => {
  let cur: TsModule.Node = node;
  while (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isTypeAssertionExpression(cur)) {
    cur = cur.expression;
  }

  return ts.isStringLiteral(cur) || ts.isNoSubstitutionTemplateLiteral(cur) ? cur.text : null;
};

const collectIdentifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): Set<string> => {
  const ids = new Set<string>();
  const visit = (node: TsModule.Node): void => {
    if (ts.isIdentifier(node)) ids.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return ids;
};

interface LiteralHit {
  readonly value: string;
  readonly line: number;
}

const isInsideFrozenEnumDecl = (ts: typeof TsModule, node: TsModule.Node, enumObjNames: ReadonlySet<string>): boolean => {
  let cur: TsModule.Node | undefined = node;
  while (cur) {
    if (ts.isVariableDeclaration(cur) && ts.isIdentifier(cur.name) && enumObjNames.has(cur.name.text)) return true;
    cur = cur.parent;
  }
  return false;
};

const isDomainNamespacedValue = (value: string): boolean => {
  if (value.startsWith('sbc-')) return true;
  return value.includes(':') && !value.includes('://') && !/\s/.test(value);
};

const collectRawLiteralUses = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  targetValues: ReadonlySet<string>,
  enumObjNames: ReadonlySet<string>,
): LiteralHit[] => {
  const hits: LiteralHit[] = [];

  const record = (node: TsModule.Node, value: string): void => {
    if (!targetValues.has(value) || isInsideFrozenEnumDecl(ts, node, enumObjNames)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    hits.push({ value, line: line + 1 });
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isBinaryExpression(node) && isEqOperator(ts, node.operatorToken.kind)) {
      const left = getLiteralText(ts, node.left);
      const right = getLiteralText(ts, node.right);
      if (left !== null) record(node.left, left);
      if (right !== null) record(node.right, right);
    } else if (ts.isCaseClause(node)) {
      const lit = getLiteralText(ts, node.expression);
      if (lit !== null) record(node.expression, lit);
    } else if (ts.isPropertyAssignment(node)) {
      const lit = getLiteralText(ts, node.initializer);
      if (lit !== null) record(node.initializer, lit);
    } else if (ts.isCallExpression(node)) {
      for (const arg of node.arguments) {
        const lit = getLiteralText(ts, arg);
        if (lit !== null) record(arg, lit);
      }
    } else if (ts.isArrayLiteralExpression(node)) {
      for (const el of node.elements) {
        const lit = getLiteralText(ts, el);
        if (lit !== null) record(el, lit);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};

/** Checks naked closed-world unions (Check 1) and raw literal bypasses of frozen enums (Check 2). */
export const checkEnumUsage = (
  ts: typeof TsModule,
  allFiles: readonly ParsedSourceFile[],
  unions: readonly DiscoveredUnion[],
  frozenEnums: readonly DiscoveredFrozenEnum[],
): string[] => {
  const violations: string[] = [];
  const fileIds = new Map<string, Set<string>>();
  for (const f of allFiles) fileIds.set(f.filePath, collectIdentifiers(ts, f.sf));

  for (const u of unions) {
    const hasPairedFrozen = frozenEnums.some((e) => e.packageRoot === u.packageRoot && sameValueSet(u.literals, e.values));
    if (hasPairedFrozen) continue;
    const litSet = new Set(u.literals);
    const matchingFiles = new Set<string>();
    for (const f of allFiles) {
      if (!fileIds.get(f.filePath)?.has(u.typeName)) continue;
      const hits = collectRawLiteralUses(ts, f.sf, litSet, new Set());
      if (hits.length > 0) matchingFiles.add(f.relPath);
    }

    if (matchingFiles.size >= 2) {
      violations.push(
        `${u.relPath}:${u.line}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Naked closed-world union "${u.typeName}" has raw string literals compared/assigned across ${matchingFiles.size} files without a paired frozen enum-object.`,
      );
    }
  }

  const enumObjNames = new Set(frozenEnums.map((e) => e.objName));
  for (const e of frozenEnums) {
    const allValSet = new Set(e.values);
    const namespacedValSet = new Set(e.values.filter(isDomainNamespacedValue));
    for (const f of allFiles) {
      const ids = fileIds.get(f.filePath);
      if (!ids) continue;
      const referencesEnumOrType = ids.has(e.objName) || e.derivedTypeNames.some((t) => ids.has(t));
      const targetValues = referencesEnumOrType ? allValSet : namespacedValSet;
      if (targetValues.size === 0) continue;

      const hits = collectRawLiteralUses(ts, f.sf, targetValues, enumObjNames);
      for (const hit of hits) {
        const key = e.keyByValue.get(hit.value) ?? hit.value;
        violations.push(
          `${f.relPath}:${hit.line}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Raw string literal "${hit.value}" bypasses frozen enum "${e.objName}"; use ${e.objName}.${key} instead.`,
        );
      }
    }
  }
  return violations;
};
