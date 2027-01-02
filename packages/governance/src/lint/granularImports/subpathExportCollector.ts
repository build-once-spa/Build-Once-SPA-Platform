import { DTS_EXTENSION, PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import {
  pickTargetString,
  readJsonMap,
  resolveFileCandidate,
  toObjectMap,
} from '#lint/encapsulation/specifierHelpers.ts';

const resolveAnyEntryFile = (pkgDir: string, rawTarget: string): string | null => {
  const tsCandidate = resolveFileCandidate(pkgDir, rawTarget);
  if (tsCandidate) return tsCandidate;

  const abs = path.isAbsolute(rawTarget) ? rawTarget : path.resolve(pkgDir, rawTarget);
  const dtsGuesses = [abs, abs.replace(/\.(?:m?js)$/, DTS_EXTENSION), `${abs}${DTS_EXTENSION}`];
  for (const guess of dtsGuesses) {
    if (fs.existsSync(guess) && fs.statSync(guess).isFile()) return path.resolve(guess);
  }
  return null;
};

const resolveLocalReexport = (pkgDir: string, fromFile: string, specifier: string): string | null => {
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    return resolveAnyEntryFile(path.dirname(fromFile), specifier);
  }
  if (!specifier.startsWith('#')) return null;

  const importsMap = toObjectMap(readJsonMap(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME))?.get('imports'));
  if (!importsMap) return null;

  const direct = importsMap.get(specifier);
  if (direct !== undefined) {
    const raw = pickTargetString(direct);
    return raw ? resolveAnyEntryFile(pkgDir, raw) : null;
  }

  for (const [pattern, target] of importsMap.entries()) {
    const star = pattern.indexOf('*');
    if (star < 0) continue;

    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (!specifier.startsWith(prefix) || !specifier.endsWith(suffix)) continue;

    const raw = pickTargetString(target);
    if (raw) {
      const sub = specifier.slice(prefix.length, suffix.length > 0 ? -suffix.length : undefined);
      return resolveAnyEntryFile(pkgDir, raw.replace('*', sub));
    }
  }
  return null;
};

const collectDirectStatementExports = (ts: typeof TsModule, st: TsModule.Statement, out: Set<string>): void => {
  if (ts.isExportAssignment(st)) {
    out.add('default');
    return;
  }
  if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause)) {
    for (const el of st.exportClause.elements) out.add(el.name.text);
    return;
  }

  const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) : undefined;
  if (!mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
  if (mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) {
    out.add('default');
    return;
  }

  if (ts.isVariableStatement(st)) {
    for (const decl of st.declarationList.declarations) if (ts.isIdentifier(decl.name)) out.add(decl.name.text);
  } else if (
    (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st)
      || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) && st.name
  ) {
    out.add(st.name.text);
  }
};

const traverseModuleExports = (
  ts: typeof TsModule,
  pkgDir: string,
  filePath: string,
  visited: Set<string>,
  out: Set<string>,
): void => {
  const canonical = path.resolve(filePath);
  if (visited.has(canonical) || !fs.existsSync(canonical)) return;
  visited.add(canonical);

  const sf = ts.createSourceFile(canonical, fs.readFileSync(canonical, 'utf8'), ts.ScriptTarget.Latest, true);
  for (const st of sf.statements) {
    collectDirectStatementExports(ts, st, out);
    if (!ts.isExportDeclaration(st) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;

    if (st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) out.add(el.name.text);
      continue;
    }
    if (st.exportClause && ts.isNamespaceExport(st.exportClause)) {
      out.add(st.exportClause.name.text);
      continue;
    }
    const target = resolveLocalReexport(pkgDir, canonical, st.moduleSpecifier.text);
    if (target) traverseModuleExports(ts, pkgDir, target, visited, out);
  }
};

/** Collects exported runtime and type symbol names exposed by a package entry file (resolving local re-exports). */
export const collectExportedSymbolsFromEntry = (
  ts: typeof TsModule,
  pkgDir: string,
  rawTarget: string,
): ReadonlySet<string> => {
  const entry = resolveAnyEntryFile(pkgDir, rawTarget);
  const symbols = new Set<string>();
  if (!entry) return symbols;
  traverseModuleExports(ts, pkgDir, entry, new Set(), symbols);
  return symbols;
};
