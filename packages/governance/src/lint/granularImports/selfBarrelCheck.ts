import path from 'node:path';
import type * as TsModule from 'typescript';
import { resolveFileCandidate } from '#lint/encapsulation/specifierHelpers.ts';
import { isTestFileName } from '#lint/lintPathUtils.ts';
import { GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID } from './constants.ts';

const BARREL_FILE_NAMES = new Set(['index.ts', 'index.mts']);

const isSelfBarrelTarget = (fromAbsFile: string, specifier: string): boolean => {
  if (specifier !== '.' && specifier !== '..' && !specifier.startsWith('./') && !specifier.startsWith('../')) {
    return false;
  }

  const targetAbs = resolveFileCandidate(path.dirname(fromAbsFile), specifier);
  if (!targetAbs || targetAbs === fromAbsFile) return false;
  if (!BARREL_FILE_NAMES.has(path.basename(targetAbs))) return false;

  const relFromBarrel = path.relative(path.dirname(targetAbs), fromAbsFile);
  return relFromBarrel !== '..' && !relFromBarrel.startsWith(`..${path.sep}`) && !path.isAbsolute(relFromBarrel);
};

/** Bans intra-slice self-barrel imports while preserving cross-feature public barrel boundaries. */
export const checkSelfBarrelImportsInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  fromAbsFile: string,
): string[] => {
  const norm = relPath.replace(/\\/g, '/');
  if (isTestFileName(path.basename(norm)) || norm.includes('__tests__/') || norm.startsWith('tests/')) {
    return [];
  }

  const hits: string[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if (
      (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) &&
      st.moduleSpecifier &&
      ts.isStringLiteral(st.moduleSpecifier)
    ) {
      const spec = st.moduleSpecifier.text;
      if (isSelfBarrelTarget(fromAbsFile, spec)) {
        hits.push(
          `${norm}:${lineOf(st)}: ${GRANULAR_CHECK_TAGS.NO_SELF_BARREL_IMPORT}: intra-slice barrel import "${spec}" creates circular dependency; import sibling leaf module directly (${GRANULAR_RULE_ID})`,
        );
      }
    }
  }

  return hits;
};
