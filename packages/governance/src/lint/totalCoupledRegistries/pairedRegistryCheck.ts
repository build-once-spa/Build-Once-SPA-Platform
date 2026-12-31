import type * as TsModule from 'typescript';

const PRIMARY_TABLE_RE = /^(?:routes|routeTable|commands|commandTable|presets|manifest|rules|entries|descriptors)$|(?:Table|Routes|Commands|Entries)$/;
const COMPANION_REGISTRY_RE = /^(?:viewRegistry|views|registry|loaders|viewLoaders|handlerRegistry|executors|renderers)$|(?:Registry|Loaders|Handlers|Renderers)$/;
const TOTALITY_ASSERTION_CALLEES = new Set([
  'assertSpanCoverage',
  'assertRoutesCoveredByRegistry',
  'checkSpanCoverage',
]);

const resolveFunctionName = (ts: typeof TsModule, node: TsModule.FunctionLikeDeclaration): string | null => {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  if (ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  if (ts.isPropertyAssignment(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  return null;
};

const collectTypeRefsInNode = (ts: typeof TsModule, node: TsModule.Node, out: Set<string>): void => {
  if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
    out.add(node.typeName.text);
  }
  ts.forEachChild(node, (child) => collectTypeRefsInNode(ts, child, out));
};

const hasCoupledGenericConstraint = (ts: typeof TsModule, node: TsModule.FunctionLikeDeclaration): boolean => {
  const typeParamNames = new Set((node.typeParameters ?? []).map((tp) => tp.name.text));

  let paramsUsingCoupledSpan = 0;
  const paramTypeRefs: Array<Set<string>> = [];

  for (const param of node.parameters) {
    if (!param.type) continue;
    const refs = new Set<string>();
    collectTypeRefsInNode(ts, param.type, refs);
    if (refs.has('CoupledSpan')) paramsUsingCoupledSpan += 1;
    paramTypeRefs.push(refs);
  }

  if (paramsUsingCoupledSpan > 0) return true;
  if (typeParamNames.size === 0) return false;

  for (const tpName of typeParamNames) {
    const refCount = paramTypeRefs.filter((refs) => refs.has(tpName)).length;
    if (refCount >= 2) return true;
  }
  return false;
};

const bodyCallsTotalityAssertion = (ts: typeof TsModule, body: TsModule.ConciseBody | undefined): boolean => {
  if (!body) return false;
  let found = false;

  const visit = (node: TsModule.Node): void => {
    if (found) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      if (TOTALITY_ASSERTION_CALLEES.has(node.expression.text)) {
        found = true;
        return;
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(body);
  return found;
};

/**
 * Flags composition functions accepting both a primary key-bearing table and a companion
 * registry without a shared generic `<TKey>` constraint or runtime `assertSpanCoverage()` call.
 */
export const checkUncoupledPairedRegistries = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const violations: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
      if (node.parameters.length >= 2 && node.body) {
        const paramNames = node.parameters
          .map((p) => (ts.isIdentifier(p.name) ? p.name.text : ''))
          .filter(Boolean);
        const primaryParam = paramNames.find((n) => PRIMARY_TABLE_RE.test(n));
        const companionParam = paramNames.find((n) => COMPANION_REGISTRY_RE.test(n) && n !== primaryParam);

        if (primaryParam && companionParam) {
          const isCoupled = hasCoupledGenericConstraint(ts, node) || bodyCallsTotalityAssertion(ts, node.body);
          if (!isCoupled) {
            const fnName = resolveFunctionName(ts, node) ?? '<anonymous>';
            const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
            violations.push(
              `${relPath}:${line + 1}: [RFC-001-TOTAL-COUPLED-REGISTRIES] Function "${fnName}" accepts paired registries (${primaryParam}, ${companionParam}) without a shared generic <TKey> constraint or runtime assertSpanCoverage() check.`,
            );
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
};
