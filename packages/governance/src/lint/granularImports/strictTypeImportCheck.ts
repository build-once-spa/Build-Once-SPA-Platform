import type * as TsModule from 'typescript';
import { GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID } from './constants.ts';

interface ValueSyntaxBinding {
  readonly name: string;
  readonly specifier: string;
  readonly line: number;
}

const collectValueSyntaxBindings = (ts: typeof TsModule, sf: TsModule.SourceFile): ValueSyntaxBinding[] => {
  const out: ValueSyntaxBinding[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly) continue;
    if (!ts.isStringLiteral(st.moduleSpecifier)) continue;
    const spec = st.moduleSpecifier.text;

    if (st.importClause.name) {
      out.push({
        name: st.importClause.name.text,
        specifier: spec,
        line: lineOf(st.importClause.name),
      });
    }

    const nb = st.importClause.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) {
      out.push({ name: nb.name.text, specifier: spec, line: lineOf(nb.name) });
    } else if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) {
        if (!el.isTypeOnly) out.push({ name: el.name.text, specifier: spec, line: lineOf(el) });
      }
    }
  }

  return out;
};

const isNonReferenceIdentifier = (ts: typeof TsModule, id: TsModule.Identifier): boolean => {
  const p = id.parent;
  if (!p) return false;

  if ((ts.isPropertyAccessExpression(p) || ts.isPropertyAssignment(p) || ts.isPropertySignature(p)) && p.name === id) return true;
  if (ts.isQualifiedName(p) && p.right === id) return true;
  if ((ts.isMethodSignature(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p)) && p.name === id) return true;
  if ((ts.isGetAccessorDeclaration(p) || ts.isSetAccessorDeclaration(p)) && p.name === id) return true;
  if (ts.isBindingElement(p) && p.propertyName === id) return true;

  if (
    (ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isInterfaceDeclaration(p)
      || ts.isTypeAliasDeclaration(p) || ts.isEnumDeclaration(p) || ts.isVariableDeclaration(p)
      || ts.isParameter(p) || ts.isTypeParameterDeclaration(p)) && p.name === id
  ) {
    return true;
  }

  return ts.isImportSpecifier(p) || ts.isNamespaceImport(p) || ts.isImportClause(p);
};

const isTypeOnlyAstPosition = (ts: typeof TsModule, id: TsModule.Identifier): boolean => {
  let prev: TsModule.Node = id;
  let cur: TsModule.Node | undefined = id.parent;

  while (cur) {
    if (ts.isComputedPropertyName(cur) && cur.expression === prev) return false;

    if (ts.isExpressionWithTypeArguments(cur)) {
      if (cur.expression === prev && cur.parent && ts.isHeritageClause(cur.parent)) {
        return !(cur.parent.token === ts.SyntaxKind.ExtendsKeyword && cur.parent.parent && ts.isClassLike(cur.parent.parent));
      }
      return true;
    }

    if (ts.isTypeNode(cur)) return true;

    if (ts.isExportSpecifier(cur)) {
      const expDecl = cur.parent?.parent;
      return cur.isTypeOnly || (Boolean(expDecl) && ts.isExportDeclaration(expDecl) && expDecl.isTypeOnly);
    }

    prev = cur;
    cur = cur.parent;
  }

  return false;
};

/** Flags value-syntax imports whose identifiers are referenced solely in TypeScript type positions. */
export const checkStrictTypeOnlyImportsInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const bindings = collectValueSyntaxBindings(ts, sf);
  if (bindings.length === 0) return [];

  const refs = new Map<string, { typeRefs: number; valueRefs: number }>();
  const visit = (node: TsModule.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node)) return;
    if (ts.isIdentifier(node) && !isNonReferenceIdentifier(ts, node)) {
      const entry = refs.get(node.text) ?? { typeRefs: 0, valueRefs: 0 };
      if (isTypeOnlyAstPosition(ts, node)) entry.typeRefs += 1;
      else entry.valueRefs += 1;
      refs.set(node.text, entry);
    }
    ts.forEachChild(node, visit);
  };

  ts.forEachChild(sf, visit);

  const hits: string[] = [];
  for (const b of bindings) {
    const counts = refs.get(b.name);
    if (counts && counts.typeRefs > 0 && counts.valueRefs === 0) {
      hits.push(
        `${relPath}:${b.line}: ${GRANULAR_CHECK_TAGS.STRICT_TYPE_ONLY_IMPORTS}: "${b.name}" from "${b.specifier}" is only used in type positions; switch to "import type" (${GRANULAR_RULE_ID})`,
      );
    }
  }
  return hits;
};
