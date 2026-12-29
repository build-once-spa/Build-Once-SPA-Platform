import type * as TsModule from 'typescript';
import type { WorkspacePackageEntry } from '#lint/encapsulation/specifierResolver.ts';
import { GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID } from './constants.ts';
import {
  getPackageSubpathIndex,
  lookupUniqueSubpathForSymbol,
  type SubpathLookupCache,
} from './subpathLookup.ts';

const extractBarePackageRoot = (specifier: string): string | null => {
  if (
    specifier.startsWith('./') || specifier.startsWith('../')
    || specifier.startsWith('#') || specifier.startsWith('/')
    || specifier.startsWith('node:')
  ) {
    return null;
  }

  const pkgName = specifier.startsWith('@')
    ? specifier.split('/').slice(0, 2).join('/')
    : (specifier.split('/')[0] ?? '');
  return specifier === pkgName && pkgName.length > 0 ? pkgName : null;
};

/** Flags root-barrel package imports whose symbols are uniquely exposed by narrower `exports` subpaths. */
export const checkPreferSubpathInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  fromAbsFile: string,
  rootDir: string,
  workspacePkgs: ReadonlyMap<string, WorkspacePackageEntry>,
  cache: SubpathLookupCache,
): string[] => {
  const hits: string[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const nb = st.importClause?.namedBindings;
    if (!nb || !ts.isNamedImports(nb)) continue;

    const spec = st.moduleSpecifier.text;
    const pkgName = extractBarePackageRoot(spec);
    if (!pkgName) continue;

    const index = getPackageSubpathIndex(ts, pkgName, fromAbsFile, rootDir, workspacePkgs, cache);
    if (!index) continue;

    for (const el of nb.elements) {
      const exportedSym = el.propertyName?.text ?? el.name.text;
      const narrowed = lookupUniqueSubpathForSymbol(index, exportedSym);
      if (!narrowed) continue;
      hits.push(
        `${relPath}:${lineOf(el)}: ${GRANULAR_CHECK_TAGS.PREFER_SUBPATH}: import "${exportedSym}" from "${narrowed}" instead of root barrel "${spec}" (${GRANULAR_RULE_ID})`,
      );
    }
  }

  return hits;
};
