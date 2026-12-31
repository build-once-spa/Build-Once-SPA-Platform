import type * as TsModule from 'typescript';
import { checkEventChannelDispatch } from './eventChannelDispatchCheck.ts';

const DOMAIN_ACTION_LITERAL_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const REDUCER_IDENT_RE = /Reducer/;

const containsReducerTypeRef = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (ts.isIdentifier(node) && REDUCER_IDENT_RE.test(node.text)) {
    return true;
  }
  let found = false;
  ts.forEachChild(node, (child) => {
    if (!found && containsReducerTypeRef(ts, child)) {
      found = true;
    }
  });
  return found;
};

const isLooseReducerRecord = (ts: typeof TsModule, node: TsModule.TypeReferenceNode): boolean => {
  if (!ts.isIdentifier(node.typeName) || node.typeName.text !== 'Record') return false;
  const typeArgs = node.typeArguments;
  if (!typeArgs || typeArgs.length !== 2) return false;
  const [keyType, valueType] = typeArgs;
  if (!keyType || !valueType) return false;
  return keyType.kind === ts.SyntaxKind.StringKeyword && containsReducerTypeRef(ts, valueType);
};

const getRawDispatchActionLiteral = (
  ts: typeof TsModule,
  node: TsModule.CallExpression,
): TsModule.StringLiteral | TsModule.NoSubstitutionTemplateLiteral | null => {
  if (!ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'dispatch') {
    return null;
  }
  const firstArg = node.arguments[0];
  if (!firstArg) return null;
  if (!ts.isStringLiteral(firstArg) && !ts.isNoSubstitutionTemplateLiteral(firstArg)) {
    return null;
  }
  return DOMAIN_ACTION_LITERAL_RE.test(firstArg.text) ? firstArg : null;
};

/**
 * Flags loose `Record<string, ...Reducer...>` reducer registries and raw `'DOMAIN/ACTION'`
 * string-literal first arguments in `.dispatch()` calls in non-test source files.
 */
export const checkClosedWorldDispatch = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const violations: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isTypeReferenceNode(node) && isLooseReducerRecord(ts, node)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      violations.push(
        `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Loose reducer registry "${node.getText(sf)}" uses open "string" keys instead of a closed action union/key type.`,
      );
    }

    if (ts.isCallExpression(node)) {
      const rawLiteral = getRawDispatchActionLiteral(ts, node);
      if (rawLiteral) {
        const { line } = sf.getLineAndCharacterOfPosition(rawLiteral.getStart(sf));
        violations.push(
          `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Raw action string literal "${rawLiteral.text}" in .dispatch() call; use a canonical action constant (e.g. STORE_ACTIONS.*) instead.`,
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  violations.push(...checkEventChannelDispatch(ts, sf, relPath));
  return violations;
};
