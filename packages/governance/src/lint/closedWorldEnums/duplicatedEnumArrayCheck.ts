import type * as TsModule from 'typescript';
import type { ParsedSourceFile } from './types.ts';

interface ArrayOccurrence {
  readonly relPath: string;
  readonly line: number;
  readonly preview: string;
}

const extractStringArrayLiterals = (
  ts: typeof TsModule,
  node: TsModule.ArrayLiteralExpression,
): string[] | null => {
  if (node.elements.length < 2) return null;
  const values: string[] = [];
  for (const el of node.elements) {
    if (ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el)) {
      values.push(el.text);
    } else {
      return null;
    }
  }
  return values;
};

/** Flags identical string-literal arrays (`length >= 2`) repeated `>= 2` times within a package (Check 3). */
export const checkDuplicatedEnumArrays = (
  ts: typeof TsModule,
  pkgFiles: readonly ParsedSourceFile[],
): string[] => {
  const occurrencesByKey = new Map<string, ArrayOccurrence[]>();

  for (const file of pkgFiles) {
    const visit = (node: TsModule.Node): void => {
      if (ts.isArrayLiteralExpression(node)) {
        const values = extractStringArrayLiterals(ts, node);
        if (values) {
          const key = JSON.stringify(values);
          const { line } = file.sf.getLineAndCharacterOfPosition(node.getStart(file.sf));
          const list = occurrencesByKey.get(key) ?? [];
          list.push({
            relPath: file.relPath,
            line: line + 1,
            preview: values.slice(0, 3).map((v) => `'${v}'`).join(', '),
          });
          occurrencesByKey.set(key, list);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }

  const violations: string[] = [];
  for (const list of occurrencesByKey.values()) {
    if (list.length < 2) continue;
    const first = list[0];
    if (!first) continue;
    for (let i = 1; i < list.length; i++) {
      const dup = list[i];
      if (!dup) continue;
      violations.push(
        `${dup.relPath}:${dup.line}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Duplicated string-literal array [${dup.preview}] (first seen at ${first.relPath}:${first.line}); extract a shared frozen enum-object.`,
      );
    }
  }
  return violations;
};
