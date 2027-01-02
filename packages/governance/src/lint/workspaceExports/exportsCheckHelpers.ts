import fs from 'node:fs';
import type * as TsModule from 'typescript';
import { pickTargetString, toObjectMap, type JsonMap } from '#lint/encapsulation/specifierHelpers.ts';

interface ParsedPackageSpecifier {
  readonly pkgName: string;
  readonly subpath: string;
}

/** Splits a bare module specifier into `{ pkgName, subpath }`, or returns `null` for relative/node/hash imports. */
export const parsePackageSpecifier = (specifier: string): ParsedPackageSpecifier | null => {
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('#') || specifier.startsWith('node:')) {
    return null;
  }

  const parts = specifier.split('/');
  if (specifier.startsWith('@')) {
    if (parts.length < 2 || !parts[0] || !parts[1]) return null;
    const pkgName = `${parts[0]}/${parts[1]}`;
    const subpath = parts.length > 2 ? `./${parts.slice(2).join('/')}` : '.';
    return { pkgName, subpath };
  }

  if (!parts[0]) return null;
  const pkgName = parts[0];
  const subpath = parts.length > 1 ? `./${parts.slice(1).join('/')}` : '.';
  return { pkgName, subpath };
};

/** Checks whether `subpath` resolves to a concrete target entry in a package's `exports` map. */
export const matchesExportsMap = (exportsMap: JsonMap, subpath: string): boolean => {
  if (exportsMap.has(subpath)) return pickTargetString(exportsMap.get(subpath)) !== null;

  for (const [pattern, target] of exportsMap.entries()) {
    const star = pattern.indexOf('*');
    if (star < 0) continue;
    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (!subpath.startsWith(prefix) || !subpath.endsWith(suffix)) continue;
    if (pickTargetString(target) !== null) return true;
  }

  return false;
};

/** Collects static and dynamic string-literal module specifiers with 1-based line numbers from a TypeScript file. */
export const collectModuleSpecifiers = (
  ts: typeof TsModule,
  filePath: string,
): readonly { readonly specifier: string; readonly line: number }[] => {
  const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
  const out: { readonly specifier: string; readonly line: number }[] = [];

  const visit = (node: TsModule.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const line = sf.getLineAndCharacterOfPosition(node.moduleSpecifier.getStart(sf)).line + 1;
      out.push({ specifier: node.moduleSpecifier.text, line });
    } else if (
      ts.isCallExpression(node)
      && node.expression.kind === ts.SyntaxKind.ImportKeyword
      && node.arguments[0]
      && ts.isStringLiteral(node.arguments[0])
    ) {
      const line = sf.getLineAndCharacterOfPosition(node.arguments[0].getStart(sf)).line + 1;
      out.push({ specifier: node.arguments[0].text, line });
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return out;
};

/** Collects all declared dependency ranges from a `package.json` `JsonMap`. */
export const collectDeclaredDependencyRanges = (pkgMap: JsonMap): ReadonlyMap<string, string> => {
  const out = new Map<string, string>();
  for (const field of [
    'dependencies',
    'peerDependencies',
    'optionalDependencies',
    'devDependencies',
  ] as const) {
    const depMap = toObjectMap(pkgMap.get(field));
    if (!depMap) continue;
    for (const [dep, range] of depMap.entries()) {
      if (typeof range === 'string' && !out.has(dep)) out.set(dep, range);
    }
  }
  return out;
};
