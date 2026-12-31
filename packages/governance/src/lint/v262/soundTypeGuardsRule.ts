import type * as TsModule from 'typescript';

const EXEMPT_LIKE_TYPES: ReadonlySet<string> = new Set(['ArrayLike']);
const BUILTIN_GUARD_TARGETS: ReadonlySet<string> = new Set([
  'Record', 'NonNullable', 'Array', 'ReadonlyArray', 'Error', 'TypeError', 'RangeError',
  'HTMLElement', 'Element', 'Node', 'Event', 'PageTransitionEvent', 'Date', 'RegExp', 'Map', 'Set', 'URL',
]);
const DISCRIMINANT_PROPS: ReadonlySet<string> = new Set(['kind', 'type', 'tag', '_tag', 'status']);

const collectLocalRequiredProps = (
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

const analyzePredicateBody = (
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
  return { hasInstanceOf, hasDiscriminantCheck, hasStringEnumCheck: hasStringCheck && hasValueCompare, checkedProps };
};

/** Flags partial/trivial `value is T` predicates, `as*` domain coercions, and `*Like` duck-type clones (`RFC-001-SOUND-TYPE-GUARDS`). */
export const checkSoundTypeGuards = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest) return [];
  const hits: string[] = [];
  const localProps = collectLocalRequiredProps(ts, sf);

  const checkTypePredicate = (node: TsModule.FunctionLikeDeclaration): void => {
    if (!node.type || !ts.isTypePredicateNode(node.type) || node.type.assertsModifier || !node.type.type || !node.body) {
      return;
    }
    if (!ts.isTypeReferenceNode(node.type.type) || !ts.isIdentifier(node.type.type.typeName)) return;
    const targetName = node.type.type.typeName.text;
    if (BUILTIN_GUARD_TARGETS.has(targetName)) return;

    const paramName = ts.isIdentifier(node.type.parameterName) ? node.type.parameterName.text : undefined;
    const { hasInstanceOf, hasDiscriminantCheck, hasStringEnumCheck, checkedProps } = analyzePredicateBody(ts, node.body, paramName);
    if (hasInstanceOf || hasDiscriminantCheck || hasStringEnumCheck) return;

    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const required = localProps.get(targetName);
    if (required && required.size >= 2) {
      let matched = 0;
      for (const prop of required) {
        if (checkedProps.has(prop)) matched += 1;
      }
      if (matched < required.size) {
        hits.push(
          `${relPath}:${line}: partial type predicate "value is ${targetName}" validates ${matched}/${required.size} required fields (RFC-001-SOUND-TYPE-GUARDS)`,
        );
      }
    } else if (checkedProps.size === 0) {
      hits.push(
        `${relPath}:${line}: trivial type predicate "value is ${targetName}" lacks property/instanceof/discriminant validation (RFC-001-SOUND-TYPE-GUARDS)`,
      );
    }
  };

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name.text.endsWith('Like')) {
      if (!EXEMPT_LIKE_TYPES.has(node.name.text)) {
        hits.push(
          `${relPath}:${line}: duck-type clone "${node.name.text}" is forbidden; import the canonical type, use Pick<T, ...>, or name DI boundaries *Port (RFC-001-SOUND-TYPE-GUARDS)`,
        );
      }
    } else if (ts.isFunctionDeclaration(node) && node.name && /^as[A-Z]/.test(node.name.text)) {
      hits.push(
        `${relPath}:${line}: domain coercion helper "${node.name.text}" is forbidden; use a validated parse* parser or canonical lookup (RFC-001-SOUND-TYPE-GUARDS)`,
      );
    } else if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      /^as[A-Z]/.test(node.name.text) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
    ) {
      hits.push(
        `${relPath}:${line}: domain coercion helper "${node.name.text}" is forbidden; use a validated parse* parser or canonical lookup (RFC-001-SOUND-TYPE-GUARDS)`,
      );
    }
    if (ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node)) {
      checkTypePredicate(node);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
