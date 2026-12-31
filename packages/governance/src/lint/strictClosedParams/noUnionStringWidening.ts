import type * as TsModule from 'typescript';
import { getNodeLine, isStringLiteralType } from './astHelpers.ts';

/** Rule tag emitted for `no-union-string-widening` violations. */
export const NO_UNION_STRING_WIDENING_TAG = 'no-union-string-widening';

/** Flags union types that mix string literals with `string` (e.g. `'a' | 'b' | string`). */
export const checkNoUnionStringWidening = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isUnionTypeNode(node)) {
      const hasStringKeyword = node.types.some((member) => member.kind === ts.SyntaxKind.StringKeyword);
      const hasStringLiteral = node.types.some((member) => isStringLiteralType(ts, member));
      if (hasStringKeyword && hasStringLiteral) {
        hits.push(
          `${relPath}:${getNodeLine(sf, node)}: [${NO_UNION_STRING_WIDENING_TAG}] union type widens string literals with raw "string"; use a closed union or explicit branded/extensible type`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
