import path from 'node:path';
import type * as TsModule from 'typescript';
import { EXEMPT_STANDARD_TOKENS } from './l0ExemptTokens.ts';
import type { DiscoveredFrozenEnum, DiscoveredUnion, ParsedSourceFile } from './types.ts';

const RULE_ID = 'RFC-001-TOTAL-COUPLED-REGISTRIES';

interface ClosedWorldDefinition {
  readonly packageRoot: string;
  readonly name: string;
  readonly kind: 'union' | 'frozen-enum' | 'const-array';
  readonly literals: readonly string[];
  readonly relPath: string;
  readonly line: number;
}

const getStringLit = (ts: typeof TsModule, node: TsModule.Node): string | null =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;

const unwrapArrayLiteral = (ts: typeof TsModule, init: TsModule.Expression): TsModule.ArrayLiteralExpression | null => {
  let expr = init;

  if (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object' &&
    expr.expression.name.text === 'freeze' &&
    expr.arguments.length === 1 &&
    expr.arguments[0]
  ) {
    expr = expr.arguments[0];
  }

  if (ts.isAsExpression(expr) || ts.isTypeAssertionExpression(expr)) expr = expr.expression;
  return ts.isArrayLiteralExpression(expr) ? expr : null;
};

const extractStringArrayValues = (ts: typeof TsModule, arr: TsModule.ArrayLiteralExpression): string[] | null => {
  if (arr.elements.length < 2) return null;
  const values: string[] = [];
  for (const el of arr.elements) {
    const lit = getStringLit(ts, el);
    if (lit === null) return null;
    values.push(lit);
  }
  return values;
};

const collectConstArrays = (ts: typeof TsModule, parsedFiles: readonly ParsedSourceFile[]): ClosedWorldDefinition[] => {
  const defs: ClosedWorldDefinition[] = [];
  for (const file of parsedFiles) {
    for (const stmt of file.sf.statements) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;

        const arr = unwrapArrayLiteral(ts, decl.initializer);
        if (!arr) continue;

        const literals = extractStringArrayValues(ts, arr);
        if (!literals) continue;

        const { line } = file.sf.getLineAndCharacterOfPosition(decl.getStart(file.sf));
        defs.push({
          packageRoot: file.packageRoot,
          name: decl.name.text,
          kind: 'const-array',
          literals,
          relPath: file.relPath,
          line: line + 1,
        });
      }
    }
  }
  return defs;
};

const normalizeLiteralKey = (literals: readonly string[]): string | null => {
  const uniqueSorted = [...new Set(literals)].sort();
  if (uniqueSorted.length < 2) return null;
  if (uniqueSorted.every((lit) => EXEMPT_STANDARD_TOKENS.has(lit))) return null;
  return uniqueSorted.join('\0');
};

const formatKindLabel = (kind: ClosedWorldDefinition['kind']): string =>
  kind === 'union' ? 'union' : kind === 'frozen-enum' ? 'enum-object' : 'const-array';

/**
 * Detects duplicate closed-world enum, union, and constant string-array definitions
 * across distinct package/shard seams within a monorepo/workspace scan (`1+1` duplicates).
 */
export const checkCrossPackageSeamDuplicates = (
  ts: typeof TsModule,
  rootDir: string,
  parsedFiles: readonly ParsedSourceFile[],
  unions: readonly DiscoveredUnion[],
  frozenEnums: readonly DiscoveredFrozenEnum[],
): string[] => {
  const definitions: ClosedWorldDefinition[] = [
    ...unions.map((u) => ({
      packageRoot: u.packageRoot,
      name: u.typeName,
      kind: 'union' as const,
      literals: u.literals,
      relPath: u.relPath,
      line: u.line,
    })),
    ...frozenEnums.map((e) => ({
      packageRoot: e.packageRoot,
      name: e.objName,
      kind: 'frozen-enum' as const,
      literals: e.values,
      relPath: path.relative(rootDir, e.filePath).replace(/\\/g, '/'),
      line: 1,
    })),
    ...collectConstArrays(ts, parsedFiles),
  ];

  const byKey = new Map<string, ClosedWorldDefinition[]>();
  for (const def of definitions) {
    const key = normalizeLiteralKey(def.literals);
    if (!key) continue;
    const list = byKey.get(key) ?? [];
    list.push(def);
    byKey.set(key, list);
  }

  const violations: string[] = [];
  for (const group of byKey.values()) {
    const first = group[0];
    if (!first) continue;
    const seenPackages = new Set<string>([first.packageRoot]);
    const preview = [...new Set(first.literals)].slice(0, 3).map((v) => `'${v}'`).join(', ');

    for (let i = 1; i < group.length; i++) {
      const dup = group[i];
      if (!dup || seenPackages.has(dup.packageRoot)) continue;
      seenPackages.add(dup.packageRoot);
      violations.push(
        `${dup.relPath}:${dup.line}: [${RULE_ID}] Cross-package duplicate closed-world ${formatKindLabel(dup.kind)} "${dup.name}" shares literals [${preview}] with "${first.name}" in ${first.relPath}; lift to a shared contract package.`,
      );
    }
  }

  return violations;
};
