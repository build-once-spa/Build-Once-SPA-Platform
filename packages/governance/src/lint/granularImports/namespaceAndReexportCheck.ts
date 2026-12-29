import type * as TsModule from 'typescript';
import type { ResolvedLintGranularImportsConfig } from '#config/types/encapsulationPolicy.ts';
import { GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID } from './constants.ts';

const matchesAllowPattern = (specifier: string, allowlist: readonly string[]): boolean => {
  for (const pattern of allowlist) {
    if (pattern === specifier) return true;
    const star = pattern.indexOf('*');
    if (star < 0) continue;

    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (specifier.startsWith(prefix) && specifier.endsWith(suffix)) return true;
  }
  return false;
};

/** Flags banned `import * as ns from '<pkg>'` namespace imports and wildcard `export *` / `export type *` re-exports. */
export const checkNamespaceAndReexportInFile = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  policy: ResolvedLintGranularImportsConfig,
): string[] => {
  const hits: string[] = [];
  const lineOf = (n: TsModule.Node): number => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

  for (const st of sf.statements) {
    if (
      policy.checkNoNamespaceImport &&
      ts.isImportDeclaration(st) &&
      !st.importClause?.isTypeOnly &&
      st.importClause?.namedBindings &&
      ts.isNamespaceImport(st.importClause.namedBindings) &&
      ts.isStringLiteral(st.moduleSpecifier)
    ) {
      const spec = st.moduleSpecifier.text;
      if (!spec.startsWith('./') && !spec.startsWith('../') && !matchesAllowPattern(spec, policy.allowNamespaceFor)) {
        const nsName = st.importClause.namedBindings.name.text;
        hits.push(
          `${relPath}:${lineOf(st)}: ${GRANULAR_CHECK_TAGS.NO_NAMESPACE_IMPORT}: namespace import "* as ${nsName}" from "${spec}" is forbidden outside allowNamespaceFor (${GRANULAR_RULE_ID})`,
        );
      }
      continue;
    }

    if (
      policy.checkNoWildcardReexport &&
      ts.isExportDeclaration(st) &&
      !st.exportClause &&
      st.moduleSpecifier &&
      ts.isStringLiteral(st.moduleSpecifier)
    ) {
      const spec = st.moduleSpecifier.text;
      const exportKind = st.isTypeOnly ? 'export type *' : 'export *';
      const isLocal = spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('#');

      if (!isLocal) {
        hits.push(
          `${relPath}:${lineOf(st)}: ${GRANULAR_CHECK_TAGS.NO_WILDCARD_REEXPORT}: external wildcard re-export "${exportKind} from '${spec}'" is forbidden; re-export explicit named symbols (${GRANULAR_RULE_ID})`,
        );
      } else if (policy.checkNoLocalWildcardReexport) {
        hits.push(
          `${relPath}:${lineOf(st)}: ${GRANULAR_CHECK_TAGS.NO_WILDCARD_REEXPORT}: local wildcard re-export "${exportKind} from '${spec}'" is forbidden; re-export explicit named symbols (${GRANULAR_RULE_ID})`,
        );
      }
    }
  }

  return hits;
};
