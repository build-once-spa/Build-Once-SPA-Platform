import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintUnusedSymbolsConfig } from '#config/types/encapsulationPolicy.ts';
import { ENCAPSULATION_MODES, ENCAPSULATION_RULE_IDS } from './constants.ts';
import { resolveTargetTsFiles } from './newFilesResolver.ts';
import { buildWorkspacePackageMap, collectPackageEntrypoints, resolveImportSpecifier } from './specifierResolver.ts';

/** Declared export site recorded for cross-file reference tracking. */
export interface DeclaredExportSymbol {
  readonly name: string;
  readonly line: number;
}

const addRef = (map: Map<string, Set<string>>, target: string | null, name: string): void => {
  if (!target) return;
  let set = map.get(target);
  if (!set) { set = new Set(); map.set(target, set); }
  set.add(name);
};

const recordConsumerRefs = (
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

      if (!st.importClause) { addRef(refs, target, '*'); continue; }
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
    if (ts.isExportAssignment(st)) { out.push({ name: 'default', line: lineOf(st) }); continue; }
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) out.push({ name: el.name.text, line: lineOf(el) });
      continue;
    }

    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) : undefined;
    if (!mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) { out.push({ name: 'default', line: lineOf(st) }); continue; }

    if (ts.isVariableStatement(st)) {
      for (const decl of st.declarationList.declarations) if (ts.isIdentifier(decl.name)) out.push({ name: decl.name.text, line: lineOf(decl) });
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) {
      out.push({ name: st.name.text, line: lineOf(st) });
    }
  }

  return out;
};

const shouldSkipExportTarget = (relPath: string, absPath: string, entrypoints: ReadonlySet<string>, policy: ResolvedLintUnusedSymbolsConfig): boolean => {
  const base = path.basename(relPath);
  if (relPath.endsWith('.d.ts') || relPath.includes('__tests__') || relPath.startsWith('tests/') || relPath.includes('.test.')) return true;
  if (policy.excludeBarrels && (base === 'index.ts' || base === 'index.mts')) return true;

  if (base === 'main.ts' || base === 'cli.ts' || relPath.endsWith('.config.ts')) return true;
  if (policy.excludeEntrypoints && entrypoints.has(absPath)) return true;
  return policy.allowlist.some((p) => (p.endsWith('*') ? relPath.startsWith(p.slice(0, -1)) : relPath === p));
};

/** Detects exports with zero production consumers, explicitly calling out test-only exports (`RFC-001-NO-UNUSED-EXPORTS`). */
export const checkUnusedExports = (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
  policy: ResolvedLintUnusedSymbolsConfig,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF || !policy.checkUnusedExports) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const targets = resolveTargetTsFiles(resolvedRoot, allTsFiles, policy);
  if (targets.length === 0) return { warnings: [], violations: [] };

  const workspacePkgs = buildWorkspacePackageMap(resolvedRoot);
  const entrypoints = collectPackageEntrypoints(workspacePkgs);
  const prodRefs = new Map<string, Set<string>>();
  const testRefs = new Map<string, Set<string>>();
  const parsedTargets = new Map<string, TsModule.SourceFile>();
  const targetSet = new Set(targets);

  for (const rawFile of allTsFiles) {
    const absPath = path.resolve(resolvedRoot, rawFile);
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    if (targetSet.has(absPath)) parsedTargets.set(absPath, sf);
    const isTest = relPath.includes('__tests__') || relPath.startsWith('tests/') || relPath.includes('.test.');
    recordConsumerRefs(ts, sf, absPath, resolvedRoot, workspacePkgs, isTest ? testRefs : prodRefs);
  }

  const hits: string[] = [];
  for (const [absPath, sf] of parsedTargets) {
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    if (shouldSkipExportTarget(relPath, absPath, entrypoints, policy)) continue;
    const prodSet = prodRefs.get(absPath);
    const testSet = testRefs.get(absPath);

    for (const exp of collectDeclaredExports(ts, sf)) {
      const usedInProd = Boolean(prodSet?.has('*') || prodSet?.has(exp.name));
      const usedInTests = Boolean(testSet?.has('*') || testSet?.has(exp.name));
      if (policy.includeTestsAsConsumers ? (usedInProd || usedInTests) : usedInProd) continue;

      hits.push(
        usedInTests
          ? `${relPath}:${exp.line}: test-only export "${exp.name}" is imported only by tests; unexport and test through the module's public entry (${ENCAPSULATION_RULE_IDS.NO_UNUSED_EXPORTS})`
          : `${relPath}:${exp.line}: unused export "${exp.name}" is not imported by any non-test module or barrel; unexport to tighten encapsulation (${ENCAPSULATION_RULE_IDS.NO_UNUSED_EXPORTS})`,
      );
    }
  }

  return policy.mode === ENCAPSULATION_MODES.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
