import type * as TsModule from 'typescript';

const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean =>
  ts.canHaveModifiers(node) && Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

const hasDeprecatedTag = (text: string, fullStart: number, start: number): boolean =>
  /@deprecated\b/.test(text.slice(fullStart, start));

const collectImportedNames = (ts: typeof TsModule, sf: TsModule.SourceFile): ReadonlySet<string> => {
  const names = new Set<string>();
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !stmt.importClause) continue;
    if (stmt.importClause.name) names.add(stmt.importClause.name.text);
    const bindings = stmt.importClause.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) names.add(el.name.text);
    }
  }
  return names;
};

const matchPassThroughTarget = (
  ts: typeof TsModule,
  params: readonly TsModule.ParameterDeclaration[],
  body: TsModule.ConciseBody,
): string | null => {
  let callExpr: TsModule.CallExpression | undefined;
  if (ts.isCallExpression(body)) {
    callExpr = body;
  } else if (ts.isBlock(body) && body.statements.length === 1) {
    const only = body.statements[0];
    if (only && ts.isReturnStatement(only) && only.expression && ts.isCallExpression(only.expression)) {
      callExpr = only.expression;
    } else if (only && ts.isExpressionStatement(only) && ts.isCallExpression(only.expression)) {
      callExpr = only.expression;
    }
  }

  if (!callExpr || !ts.isIdentifier(callExpr.expression) || callExpr.arguments.length !== params.length) {
    return null;
  }

  for (let i = 0; i < params.length; i += 1) {
    const param = params[i];
    const arg = callExpr.arguments[i];
    if (!param || !arg || !ts.isIdentifier(param.name) || param.initializer || param.dotDotDotToken) return null;
    if (!ts.isIdentifier(arg) || arg.text !== param.name.text) return null;
  }

  return callExpr.expression.text;
};

/** Flags pure identity `export type AppFoo = SharedFoo` synonyms and 1:1 pass-through wrappers in app layers (`RFC-001-NO-SYNONYM-ALIASES`). */
export const checkNoSynonymAliases = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest || (!relPath.startsWith('apps/') && !relPath.includes('/apps/'))) return [];

  const importedNames = collectImportedNames(ts, sf);
  const hits: string[] = [];

  for (const stmt of sf.statements) {
    if (!hasExportModifier(ts, stmt) || hasDeprecatedTag(text, stmt.getFullStart(), stmt.getStart(sf))) continue;
    const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;

    if (
      ts.isTypeAliasDeclaration(stmt) &&
      !stmt.typeParameters?.length &&
      ts.isTypeReferenceNode(stmt.type) &&
      !stmt.type.typeArguments?.length &&
      ts.isIdentifier(stmt.type.typeName)
    ) {
      const target = stmt.type.typeName.text;
      if (target !== stmt.name.text && importedNames.has(target)) {
        hits.push(
          `${relPath}:${line}: pure identity type synonym "${stmt.name.text} = ${target}" in app layer; import "${target}" directly (RFC-001-NO-SYNONYM-ALIASES)`,
        );
      }
      continue;
    }

    if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
      const target = matchPassThroughTarget(ts, stmt.parameters, stmt.body);
      if (target && importedNames.has(target)) {
        hits.push(
          `${relPath}:${line}: 1:1 pass-through wrapper "${stmt.name.text}" forwards arguments unchanged to "${target}" (RFC-001-NO-SYNONYM-ALIASES)`,
        );
      }
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer || !ts.isArrowFunction(decl.initializer)) continue;
        const target = matchPassThroughTarget(ts, decl.initializer.parameters, decl.initializer.body);
        if (target && importedNames.has(target)) {
          hits.push(
            `${relPath}:${line}: 1:1 pass-through wrapper "${decl.name.text}" forwards arguments unchanged to "${target}" (RFC-001-NO-SYNONYM-ALIASES)`,
          );
        }
      }
    }
  }

  return hits;
};
