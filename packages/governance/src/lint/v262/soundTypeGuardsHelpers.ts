import type * as TsModule from 'typescript';

const DISCRIMINANT_PROPS: ReadonlySet<string> = new Set(['kind', 'type', 'tag', '_tag', 'status']);

/** Collects required property names for local interface and type-literal declarations. */
export const collectLocalRequiredProps = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
): ReadonlyMap<string, ReadonlySet<string>> => {
  const map = new Map<string, ReadonlySet<string>>();
  const extractMembers = (members: readonly TsModule.TypeElement[]): ReadonlySet<string> => {
    const props = new Set<string>();
    for (const member of members) {
      if (ts.isPropertySignature(member) && !member.questionToken && member.name && ts.isIdentifier(member.name)) {
        props.add(member.name.text);
      }
    }
    return props;
  };

  for (const stmt of sf.statements) {
    if (ts.isInterfaceDeclaration(stmt)) {
      map.set(stmt.name.text, extractMembers(stmt.members));
    } else if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
      map.set(stmt.name.text, extractMembers(stmt.type.members));
    }
  }
  return map;
};

/** Inspects a type predicate body for instanceof, discriminant, string enum, and property checks. */
export const analyzePredicateBody = (
  ts: typeof TsModule,
  body: TsModule.ConciseBody,
  paramName: string | undefined,
): { hasInstanceOf: boolean; hasDiscriminantCheck: boolean; hasStringEnumCheck: boolean; checkedProps: ReadonlySet<string> } => {
  let hasInstanceOf = false;
  let hasDiscriminantCheck = false;
  let hasStringCheck = false;
  let hasValueCompare = false;
  const checkedProps = new Set<string>();

  const visit = (node: TsModule.Node): void => {
    if (ts.isBinaryExpression(node)) {
      if (node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) hasInstanceOf = true;
      else if (node.operatorToken.kind === ts.SyntaxKind.InKeyword && ts.isStringLiteral(node.left)) checkedProps.add(node.left.text);
      else if (
        (node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken || node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken)
      ) {
        if (ts.isPropertyAccessExpression(node.left) && DISCRIMINANT_PROPS.has(node.left.name.text)) hasDiscriminantCheck = true;
        if (ts.isTypeOfExpression(node.left) && ts.isStringLiteral(node.right) && node.right.text === 'string') hasStringCheck = true;
        if (paramName && ((ts.isIdentifier(node.left) && node.left.text === paramName) || (ts.isIdentifier(node.right) && node.right.text === paramName))) hasValueCompare = true;
      }
    } else if (ts.isPropertyAccessExpression(node)) {
      if (!paramName || (ts.isIdentifier(node.expression) && node.expression.text === paramName)) checkedProps.add(node.name.text);
    } else if (
      ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'Object' &&
      node.expression.name.text === 'hasOwn' && node.arguments[1] && ts.isStringLiteral(node.arguments[1])
    ) {
      checkedProps.add(node.arguments[1].text);
    } else if (ts.isSwitchStatement(node) && ts.isPropertyAccessExpression(node.expression) && DISCRIMINANT_PROPS.has(node.expression.name.text)) {
      hasDiscriminantCheck = true;
    }
    ts.forEachChild(node, visit);
  };

  visit(body);
  return {
    hasInstanceOf,
    hasDiscriminantCheck,
    hasStringEnumCheck: hasStringCheck && hasValueCompare,
    checkedProps,
  };
};
