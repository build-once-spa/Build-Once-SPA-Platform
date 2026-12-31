import type * as TsModule from 'typescript';

const ROUTE_ATTRS = new Set(['data-active-view', 'data-layout-variant', 'data-panel']);

type AsyncFnNode =
  | TsModule.FunctionDeclaration
  | TsModule.FunctionExpression
  | TsModule.ArrowFunction
  | TsModule.MethodDeclaration;

const isFunctionLike = (ts: typeof TsModule, node: TsModule.Node): node is AsyncFnNode =>
  ts.isFunctionDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node) ||
  ts.isMethodDeclaration(node);

const hasAsyncModifier = (ts: typeof TsModule, node: AsyncFnNode): boolean =>
  Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword));

const collectTopLevelAwaitAndSetAttr = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  fnNode: AsyncFnNode,
): { maxAwaitStart: number; calls: Array<{ attr: string; pos: number; line: number }> } => {
  let maxAwaitStart = -1;
  const calls: Array<{ attr: string; pos: number; line: number }> = [];

  const visit = (node: TsModule.Node): void => {
    if (node !== fnNode && isFunctionLike(ts, node)) return;
    if (ts.isAwaitExpression(node)) {
      const start = node.getStart(sf);
      if (start > maxAwaitStart) maxAwaitStart = start;
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'setAttribute' &&
      node.arguments.length >= 1
    ) {
      const firstArg = node.arguments[0];
      if (firstArg !== undefined && ts.isStringLiteral(firstArg) && ROUTE_ATTRS.has(firstArg.text)) {
        const pos = node.getStart(sf);
        const line = sf.getLineAndCharacterOfPosition(pos).line + 1;
        calls.push({ attr: firstArg.text, pos, line });
      }
    }
    ts.forEachChild(node, visit);
  };

  if (fnNode.body) ts.forEachChild(fnNode.body, visit);
  return { maxAwaitStart, calls };
};

/** Flags `setAttribute('data-active-view' | 'data-layout-variant' | 'data-panel', ...)` before an `await` in the same async function. */
export const checkPrematureRouteAttributeFlip = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): readonly string[] => {
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (isFunctionLike(ts, node) && hasAsyncModifier(ts, node)) {
      const { maxAwaitStart, calls } = collectTopLevelAwaitAndSetAttr(ts, sf, node);
      if (maxAwaitStart >= 0) {
        for (const call of calls) {
          if (call.pos < maxAwaitStart) {
            hits.push(
              `${relPath}:${call.line}: premature route-attribute flip \`setAttribute('${call.attr}', ...)\` before \`await\` in async function; commit route attributes synchronously after async work resolves`,
            );
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  ts.forEachChild(sf, visit);
  return hits;
};
