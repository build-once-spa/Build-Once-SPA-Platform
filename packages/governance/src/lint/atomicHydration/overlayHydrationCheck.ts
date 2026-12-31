import type * as TsModule from 'typescript';

const OVERLAY_CLASS_RE = /(overlay|tour|banner|modal|dialog|drawer|popover|tooltip|toast)/i;
const GUARD_IDENT_RE = /^(hidden|ready|isReady|hydrated|isHydrated|unhydrated|empty|isEmpty|dismissed|state|readiness|hasAttribute|open|visible|items|steps|data)$/i;

type ClassNode = TsModule.ClassDeclaration | TsModule.ClassExpression;

const findMethod = (ts: typeof TsModule, cls: ClassNode, name: string): TsModule.MethodDeclaration | undefined =>
  cls.members.find(
    (m): m is TsModule.MethodDeclaration =>
      ts.isMethodDeclaration(m) && ts.isIdentifier(m.name) && m.name.text === name && m.body !== undefined,
  );

const isThisRenderCall = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  node.expression.expression.kind === ts.SyntaxKind.ThisKeyword &&
  node.expression.name.text === 'render';

const callsThisRender = (ts: typeof TsModule, method: TsModule.MethodDeclaration): boolean => {
  let found = false;

  const visit = (node: TsModule.Node): void => {
    if (found) return;

    if (isThisRenderCall(ts, node)) {
      found = true;
      return;
    }

    ts.forEachChild(node, visit);
  };

  if (method.body) ts.forEachChild(method.body, visit);
  return found;
};

const isShadowWriteProp = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  ts.isPropertyAccessExpression(node) && (
    (node.expression.kind === ts.SyntaxKind.ThisKeyword && (node.name.text === 'shadowRoot' || node.name.text === 'attachShadow')) ||
    node.name.text === 'innerHTML' || node.name.text === 'replaceChildren' || node.name.text === 'textContent'
  );

const writesShadowDom = (ts: typeof TsModule, method: TsModule.MethodDeclaration): boolean => {
  let found = false;

  const visit = (node: TsModule.Node): void => {
    if (found) return;

    if (isShadowWriteProp(ts, node)) {
      found = true;
      return;
    }

    ts.forEachChild(node, visit);
  };

  if (method.body) ts.forEachChild(method.body, visit);
  return found;
};

const exprHasGuardToken = (ts: typeof TsModule, expr: TsModule.Node): boolean => {
  let hit = false;

  const walk = (n: TsModule.Node): void => {
    if (hit) return;

    if ((ts.isIdentifier(n) && GUARD_IDENT_RE.test(n.text)) || (ts.isStringLiteral(n) && (n.text === 'hidden' || n.text === 'unhydrated' || n.text === 'ready'))) {
      hit = true;
      return;
    }

    ts.forEachChild(n, walk);
  };

  walk(expr);
  return hit;
};

const hasReadinessOrHiddenGuard = (ts: typeof TsModule, method: TsModule.MethodDeclaration): boolean => {
  let guarded = false;

  const visit = (node: TsModule.Node): void => {
    if (guarded) return;

    if (ts.isIfStatement(node) && exprHasGuardToken(ts, node.expression)) {
      guarded = true;
      return;
    }

    ts.forEachChild(node, visit);
  };

  if (method.body) ts.forEachChild(method.body, visit);
  return guarded;
};

/** Flags Custom Element overlay/tour/banner/modal classes calling `this.render()` in `connectedCallback()` without a readiness/hidden guard. */
export const checkUnguardedOverlayHydration = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): readonly string[] => {
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if ((ts.isClassDeclaration(node) || ts.isClassExpression(node)) && node.name && OVERLAY_CLASS_RE.test(node.name.text)) {
      const connected = findMethod(ts, node, 'connectedCallback');
      const render = findMethod(ts, node, 'render');
      if (connected && render && callsThisRender(ts, connected) && writesShadowDom(ts, render)) {
        const guarded = hasReadinessOrHiddenGuard(ts, render) || hasReadinessOrHiddenGuard(ts, connected);
        if (!guarded) {
          const line = sf.getLineAndCharacterOfPosition(render.getStart(sf)).line + 1;
          hits.push(
            `${relPath}:${line}: unguarded overlay hydration render in \`${node.name.text}.render()\` called from \`connectedCallback()\`; guard Shadow DOM writes with \`this.hidden\` or a readiness check`,
          );
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  ts.forEachChild(sf, visit);
  return hits;
};
