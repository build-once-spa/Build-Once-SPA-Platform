import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintUnusedSymbolsConfig } from '#config/types/encapsulationPolicy.ts';
import { ENCAPSULATION_MODES, ENCAPSULATION_RULE_IDS } from './constants.ts';
import { resolveTargetTsFiles } from './newFilesResolver.ts';

interface ImportedBinding {
  readonly name: string;
  readonly line: number;
}

const collectImportedBindings = (ts: typeof TsModule, sf: TsModule.SourceFile): ImportedBinding[] => {
  const bindings: ImportedBinding[] = [];

  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue;
    const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

    if (st.importClause.name) {
      bindings.push({ name: st.importClause.name.text, line: lineOf(st.importClause.name) });
    }

    const nb = st.importClause.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) {
      bindings.push({ name: nb.name.text, line: lineOf(nb.name) });
    } else if (nb && ts.isNamedImports(nb)) {
      for (const spec of nb.elements) {
        bindings.push({ name: spec.name.text, line: lineOf(spec.name) });
      }
    }
  }

  return bindings;
};

const isNonReferenceIdentifier = (ts: typeof TsModule, id: TsModule.Identifier): boolean => {
  const p = id.parent;
  if (!p) return false;
  if (ts.isPropertyAccessExpression(p) && p.name === id) return true;
  if (ts.isQualifiedName(p) && p.right === id) return true;
  if (ts.isPropertyAssignment(p) && p.name === id) return true;
  if (ts.isPropertySignature(p) && p.name === id) return true;

  if (ts.isMethodSignature(p) && p.name === id) return true;
  if ((ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p)) && p.name === id) return true;
  if ((ts.isGetAccessorDeclaration(p) || ts.isSetAccessorDeclaration(p)) && p.name === id) return true;

  if (ts.isBindingElement(p) && p.propertyName === id) return true;
  if (ts.isImportSpecifier(p) || ts.isNamespaceImport(p) || ts.isImportClause(p)) return true;
  return false;
};

const collectUsedIdentifierNames = (ts: typeof TsModule, sf: TsModule.SourceFile): Set<string> => {
  const used = new Set<string>();

  const visit = (node: TsModule.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node)) return;
    if (ts.isIdentifier(node) && !isNonReferenceIdentifier(ts, node)) {
      used.add(node.text);
    }
    ts.forEachChild(node, visit);
  };

  ts.forEachChild(sf, visit);
  return used;
};

/** Finds unused import bindings within a single parsed TypeScript source file. */
export const checkUnusedImportsInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const bindings = collectImportedBindings(ts, sf);
  if (bindings.length === 0) return [];

  const used = collectUsedIdentifierNames(ts, sf);
  return bindings
    .filter((b) => !used.has(b.name))
    .map((b) => `${relPath}:${b.line}: unused import "${b.name}" (${ENCAPSULATION_RULE_IDS.NO_UNUSED_IMPORTS})`);
};

/** Checks target TypeScript files for unused value or type import bindings (`RFC-001-NO-UNUSED-IMPORTS`). */
export const checkUnusedImports = (
  ts: typeof TsModule,
  rootDir: string,
  candidateTsFiles: readonly string[],
  policy: ResolvedLintUnusedSymbolsConfig,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF || !policy.checkUnusedImports) return { warnings: [], violations: [] };

  const resolvedRoot = path.resolve(rootDir);
  const targets = resolveTargetTsFiles(resolvedRoot, candidateTsFiles, policy);
  const hits: string[] = [];

  for (const absPath of targets) {
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    hits.push(...checkUnusedImportsInFile(ts, sf, relPath));
  }

  return policy.mode === ENCAPSULATION_MODES.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
