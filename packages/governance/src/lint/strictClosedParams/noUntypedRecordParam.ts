import type * as TsModule from 'typescript';
import { getNodeLine, hasExportModifier } from './astHelpers.ts';

/** Rule tag emitted for `no-untyped-record-param` violations. */
export const NO_UNTYPED_RECORD_PARAM_TAG = 'no-untyped-record-param';

const EXEMPT_SEAM_PATH_RE = /(?:^|\/)(?:telemetry|logging|metrics|events|plugins?)(?:\/|\.ts$)/i;
const EXEMPT_SEAM_PARAM_NAMES: ReadonlySet<string> = new Set([
  'fields',
  'attributes',
  'bindings',
  'metadata',
  'extra',
  'extensions',
  'context',
  'telemetry',
  'payload',
]);

const isRecordStringUnknown = (ts: typeof TsModule, typeNode: TsModule.TypeNode | undefined): boolean => {
  if (!typeNode || !ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return false;
  const name = typeNode.typeName.text;
  if (name === 'Readonly' && typeNode.typeArguments?.length === 1) {
    return isRecordStringUnknown(ts, typeNode.typeArguments[0]);
  }

  if (name !== 'Record' || typeNode.typeArguments?.length !== 2) return false;
  const [keyArg, valArg] = typeNode.typeArguments;
  return Boolean(keyArg && valArg && keyArg.kind === ts.SyntaxKind.StringKeyword && valArg.kind === ts.SyntaxKind.UnknownKeyword);
};

/** Flags `Record<string, unknown>` on exported domain parameters outside explicit telemetry/extensibility seams. */
export const checkNoUntypedRecordParam = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  if (EXEMPT_SEAM_PATH_RE.test(relPath)) return [];
  const hits: string[] = [];

  const checkParams = (params: readonly TsModule.ParameterDeclaration[]): void => {
    for (const param of params) {
      if (!ts.isIdentifier(param.name) || EXEMPT_SEAM_PARAM_NAMES.has(param.name.text)) continue;
      if (isRecordStringUnknown(ts, param.type)) {
        hits.push(
          `${relPath}:${getNodeLine(sf, param)}: [${NO_UNTYPED_RECORD_PARAM_TAG}] exported parameter "${param.name.text}" uses untyped Record<string, unknown>; model closed domain fields explicitly`,
        );
      }
    }
  };

  for (const stmt of sf.statements) {
    if (!hasExportModifier(ts, stmt)) continue;
    if (ts.isFunctionDeclaration(stmt)) {
      checkParams(stmt.parameters);
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (decl.initializer && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))) {
          checkParams(decl.initializer.parameters);
        }
      }
    }
  }

  return hits;
};
