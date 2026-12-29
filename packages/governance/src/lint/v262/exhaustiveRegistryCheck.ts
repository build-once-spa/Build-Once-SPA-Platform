import type * as TsModule from 'typescript';

const REGISTRY_NAME_RE = /(Routes|Loaders|Registry|Handlers|Views)$/i;
const CONSTANT_MAP_RE = /(?:_EVENTS|_TAGS|_ROUTES|^STORAGE_KEYS)$/;
const FINITE_KEY_RE = /(Id|View|Route)$/;

const isConstFrozenExpr = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (ts.isAsExpression(expr) && ts.isTypeReferenceNode(expr.type) && ts.isIdentifier(expr.type.typeName)) {
    return expr.type.typeName.text === 'const';
  }
  if (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object' &&
    expr.expression.name.text === 'freeze' &&
    expr.arguments[0]
  ) {
    return isConstFrozenExpr(ts, expr.arguments[0]);
  }
  return false;
};

const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  ts.canHaveModifiers(node) && Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

/** Flags `Partial<Record<...>>` / `Record<string, ...>` in route/component registries and unfrozen constant maps (`RFC-001-EXHAUSTIVE-TYPED-REGISTRIES`). */
export const checkExhaustiveTypedRegistries = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest || relPath.includes('/serializers/') || relPath.includes('/parsers/')) return [];

  const hits: string[] = [];

  const checkTypeNode = (name: string, typeNode: TsModule.TypeNode, line: number): void => {
    if (!ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return;
    const typeName = typeNode.typeName.text;

    if (typeName === 'Partial' && typeNode.typeArguments?.[0]) {
      const inner = typeNode.typeArguments[0];
      if (ts.isTypeReferenceNode(inner) && ts.isIdentifier(inner.typeName) && inner.typeName.text === 'Record') {
        const keyText = inner.typeArguments?.[0]?.getText(sf) ?? '';
        if (REGISTRY_NAME_RE.test(name) || FINITE_KEY_RE.test(keyText) || keyText.includes('|')) {
          hits.push(
            `${relPath}:${line}: partial registry "${name}" uses Partial<Record<...>>; use exhaustive Record<...> or satisfies Record<...> (RFC-001-EXHAUSTIVE-TYPED-REGISTRIES)`,
          );
        }
      }
      return;
    }

    if (
      typeName === 'Record' &&
      REGISTRY_NAME_RE.test(name) &&
      typeNode.typeArguments?.[0]?.kind === ts.SyntaxKind.StringKeyword
    ) {
      hits.push(
        `${relPath}:${line}: loose registry "${name}" uses Record<string, ...>; use a finite union key type (RFC-001-EXHAUSTIVE-TYPED-REGISTRIES)`,
      );
    }
  };

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (ts.isVariableStatement(node)) {
      const exported = hasExportModifier(ts, node);

      for (const decl of node.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name)) continue;

        const name = decl.name.text;
        if (decl.type) checkTypeNode(name, decl.type, line);

        if (
          exported &&
          CONSTANT_MAP_RE.test(name) &&
          decl.initializer &&
          ts.isObjectLiteralExpression(decl.initializer) &&
          !isConstFrozenExpr(ts, decl.initializer)
        ) {
          hits.push(
            `${relPath}:${line}: exported constant map "${name}" must use \`as const\` (RFC-001-EXHAUSTIVE-TYPED-REGISTRIES)`,
          );
        }
      }
    } else if (ts.isTypeAliasDeclaration(node)) {
      checkTypeNode(node.name.text, node.type, line);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
