import type * as TsModule from 'typescript';
import { resolveImportSpecifier, type buildWorkspacePackageMap } from './specifierResolver.ts';

/** Declared export site recorded for cross-file reference tracking. */
export interface DeclaredExportSymbol {
  readonly name: string;
  readonly line: number;
}

const addRef = (map: Map<string, Set<string>>, target: string | null, name: string): void => {
  if (!target) return;
  let set = map.get(target);
  if (!set) {
    set = new Set();
    map.set(target, set);
  }
  set.add(name);
};

/** Records static and dynamic import/re-export consumer references from one source file. */
export const recordConsumerRefs = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  fromAbsFile: string,
  rootDir: string,
  workspacePkgs: ReturnType<typeof buildWorkspacePackageMap>,
  refs: Map<string, Set<string>>,
): void => {
  const resolve = (spec: string): string | null => resolveImportSpecifier(spec, fromAbsFile, rootDir, workspacePkgs);

  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const target = resolve(st.moduleSpecifier.text);
      if (target === fromAbsFile) continue;

      if (!st.importClause) {
        addRef(refs, target, '*');
        continue;
      }
      if (st.importClause.name) addRef(refs, target, 'default');

      const nb = st.importClause.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) addRef(refs, target, '*');
      else if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) addRef(refs, target, el.propertyName?.text ?? el.name.text);
      continue;
    }

    if (ts.isExportDeclaration(st) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) {
      const target = resolve(st.moduleSpecifier.text);
      if (target === fromAbsFile) continue;

      if (!st.exportClause || ts.isNamespaceExport(st.exportClause)) addRef(refs, target, '*');
      else if (ts.isNamedExports(st.exportClause)) for (const el of st.exportClause.elements) addRef(refs, target, el.propertyName?.text ?? el.name.text);
    }
  }

  const scanDynamic = (node: TsModule.Node): void => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      addRef(refs, resolve(node.arguments[0].text), '*');
    }
    ts.forEachChild(node, scanDynamic);
  };
  ts.forEachChild(sf, scanDynamic);
};

/** Collects all top-level exported symbol names (values, types, default, and local export clauses). */
export const collectDeclaredExports = (ts: typeof TsModule, sf: TsModule.SourceFile): readonly DeclaredExportSymbol[] => {
  const out: DeclaredExportSymbol[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if (ts.isExportAssignment(st)) {
      out.push({ name: 'default', line: lineOf(st) });
      continue;
    }
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) out.push({ name: el.name.text, line: lineOf(el) });
      continue;
    }

    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) : undefined;
    if (!mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
      out.push({ name: 'default', line: lineOf(st) });
      continue;
    }

    if (ts.isVariableStatement(st)) {
      for (const decl of st.declarationList.declarations) if (ts.isIdentifier(decl.name)) out.push({ name: decl.name.text, line: lineOf(decl) });
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) {
      out.push({ name: st.name.text, line: lineOf(st) });
    }
  }

  return out;
};
