import type * as TsModule from 'typescript';
import { getNodeLine } from './astHelpers.ts';

/** Rule tag emitted for `no-wide-state-string` violations. */
export const NO_WIDE_STATE_STRING_TAG = 'no-wide-state-string';

const FINITE_STATE_IDENTIFIERS: ReadonlySet<string> = new Set([
  'status',
  'state',
  'phase',
  'mode',
  'playMethod',
  'eventName',
  'action',
]);

const getIdentifierName = (ts: typeof TsModule, name: TsModule.PropertyName | TsModule.BindingName): string | undefined =>
  ts.isIdentifier(name) ? name.text : undefined;

/** Flags finite state/lifecycle fields and parameters typed as raw `string`. */
export const checkNoWideStateString = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const hits: string[] = [];

  const checkMember = (
    node: TsModule.Node,
    nameNode: TsModule.PropertyName | TsModule.BindingName,
    typeNode: TsModule.TypeNode | undefined,
  ): void => {
    if (!typeNode || typeNode.kind !== ts.SyntaxKind.StringKeyword) return;
    const id = getIdentifierName(ts, nameNode);
    if (!id || !FINITE_STATE_IDENTIFIERS.has(id)) return;
    hits.push(
      `${relPath}:${getNodeLine(sf, node)}: [${NO_WIDE_STATE_STRING_TAG}] finite state/lifecycle identifier "${id}" is typed as raw "string"; use a closed union or frozen enum-object`,
    );
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isParameter(node)) checkMember(node, node.name, node.type);
    else if (ts.isPropertySignature(node) || ts.isPropertyDeclaration(node)) checkMember(node, node.name, node.type);
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
