import type * as TsModule from 'typescript';

const REFLECT_METHODS: ReadonlySet<string> = new Set(['get', 'set', 'construct']);
const DOM_RECEIVER_RE = /^(el|element|root|shadowRoot|host|doc|document|win|window|globalThis|node)$/i;

const isDomReceiver = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (expr.kind === ts.SyntaxKind.ThisKeyword) return true;
  if (ts.isIdentifier(expr)) return DOM_RECEIVER_RE.test(expr.text);
  if (ts.isPropertyAccessExpression(expr)) {
    return expr.name.text === 'shadowRoot' || DOM_RECEIVER_RE.test(expr.name.text);
  }
  return false;
};

/** Flags `Reflect.get/set/construct`, `: object` widening wrappers, and missing `HTMLElementTagNameMap` entries (`RFC-001-NO-REFLECT-ANY-ESCAPE`). */
export const checkReflectAnyEscape = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  relPath: string,
  options: { readonly isTest: boolean; readonly inPlatform: boolean; readonly allowCast: boolean },
): string[] => {
  if (options.isTest || options.inPlatform || options.allowCast || /(?:^|\/)domGuards\.ts$/.test(relPath)) {
    return [];
  }

  const hits: string[] = [];
  const hasTagNameMap = text.includes('HTMLElementTagNameMap');

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'Reflect' &&
      REFLECT_METHODS.has(node.expression.name.text)
    ) {
      const target = node.arguments[0];
      if (target && (ts.isObjectLiteralExpression(target) || isDomReceiver(ts, target))) {
        hits.push(
          `${relPath}:${line}: Reflect.${node.expression.name.text}() any-escape is forbidden; use typed interfaces or domGuards (RFC-001-NO-REFLECT-ANY-ESCAPE)`,
        );
      }
    }

    if (ts.isVariableDeclaration(node) && node.type?.kind === ts.SyntaxKind.ObjectKeyword && node.initializer) {
      hits.push(
        `${relPath}:${line}: object-typed widening wrapper (${node.name.getText(sf)}: object) is forbidden; use a typed interface or type guard (RFC-001-NO-REFLECT-ANY-ESCAPE)`,
      );
    }

    if (
      !hasTagNameMap &&
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'customElements' &&
      node.expression.name.text === 'define' &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text.startsWith('sbc-')
    ) {
      hits.push(
        `${relPath}:${line}: customElements.define('${node.arguments[0].text}') must declare an HTMLElementTagNameMap entry (RFC-001-NO-REFLECT-ANY-ESCAPE)`,
      );
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
