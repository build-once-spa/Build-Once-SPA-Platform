import type * as TsModule from 'typescript';
import { isEventBusMethod } from '@build-once-spa/contracts/events';

const COLON_EVENT_LITERAL_RE = /^[a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;

const EVENT_CHANNEL_RULE_ID = /*#__PURE__*/ Object.freeze({
  TOTAL_COUPLED_REGISTRIES: 'RFC-001-TOTAL-COUPLED-REGISTRIES',
} as const);

const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const REPEATED_HELPER_THRESHOLD = 3;

interface HelperChannelCall {
  readonly node: TsModule.StringLiteral | TsModule.NoSubstitutionTemplateLiteral;
  readonly text: string;
}

const getColonEventArg = (
  ts: typeof TsModule,
  node: TsModule.CallExpression,
): TsModule.StringLiteral | TsModule.NoSubstitutionTemplateLiteral | null => {
  const firstArg = node.arguments[0];
  if (!firstArg) return null;
  if (!ts.isStringLiteral(firstArg) && !ts.isNoSubstitutionTemplateLiteral(firstArg)) {
    return null;
  }
  return COLON_EVENT_LITERAL_RE.test(firstArg.text) ? firstArg : null;
};

/**
 * Flags raw colon-delimited `'domain:event'` string literals in `.emit()`, `.on()`, `.once()`,
 * `.off()` calls and repeated helper calls (`>= 3` distinct channels in one non-test file).
 */
export const checkEventChannelDispatch = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  if (TEST_FILE_RE.test(relPath)) return [];

  const violations: string[] = [];
  const helperCalls: HelperChannelCall[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isCallExpression(node)) {
      const literal = getColonEventArg(ts, node);
      if (literal) {
        if (ts.isPropertyAccessExpression(node.expression) && isEventBusMethod(node.expression.name.text)) {
          const { line } = sf.getLineAndCharacterOfPosition(literal.getStart(sf));
          violations.push(
            `${relPath}:${line + 1}: [${EVENT_CHANNEL_RULE_ID.TOTAL_COUPLED_REGISTRIES}] Raw event channel string literal "${literal.text}" in .${node.expression.name.text}() call; use a canonical event constant/registry instead.`,
          );
        } else {
          helperCalls.push({ node: literal, text: literal.text });
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);

  const distinct = new Set(helperCalls.map((c) => c.text));
  if (distinct.size >= REPEATED_HELPER_THRESHOLD) {
    for (const call of helperCalls) {
      const { line } = sf.getLineAndCharacterOfPosition(call.node.getStart(sf));
      violations.push(
        `${relPath}:${line + 1}: [${EVENT_CHANNEL_RULE_ID.TOTAL_COUPLED_REGISTRIES}] Repeated raw event channel string literal "${call.text}" in helper call (${distinct.size} distinct channels in file); use a canonical event constant/registry instead.`,
      );
    }
  }

  return violations;
};
