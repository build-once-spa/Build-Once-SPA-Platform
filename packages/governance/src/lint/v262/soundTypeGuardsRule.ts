import type * as TsModule from 'typescript';
import { analyzePredicateBody, collectLocalRequiredProps } from './soundTypeGuardsHelpers.ts';

const EXEMPT_LIKE_TYPES: ReadonlySet<string> = new Set(['ArrayLike']);
const BUILTIN_GUARD_TARGETS: ReadonlySet<string> = new Set([
  'Record', 'NonNullable', 'Array', 'ReadonlyArray', 'Error', 'TypeError', 'RangeError',
  'HTMLElement', 'Element', 'Node', 'Event', 'PageTransitionEvent', 'Date', 'RegExp', 'Map', 'Set', 'URL',
]);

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
