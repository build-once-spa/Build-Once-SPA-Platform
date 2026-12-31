import type * as TsModule from 'typescript';

/** Canonical rule metadata for `checkNoStaticDeferredImport`. */
export const NO_STATIC_DEFERRED_IMPORT_RULE = /*#__PURE__*/ Object.freeze({
  RFC_ID: 'RFC-001-LAZY-NON-ENTRY-ROUTES',
  CHECK_ID: 'no-static-deferred-import',
} as const);

const BOOT_TIER_FILE_RE = /(?:^|\/)(?:bootstrap\/|(?:main|index)\.[cm]?[jt]sx?$)/;
const DEFERRED_SPECIFIER_RE = /(?:^|\/)(?:deferred|integrations)(?:\/|$)|\.lazy(?:\.[cm]?[jt]sx?)?$/;

const isTypeOnlyImport = (ts: typeof TsModule, stmt: TsModule.ImportDeclaration): boolean => {
  const clause = stmt.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (!clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
    return clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((el) => el.isTypeOnly);
  }
  return false;
};

/**
 * Flags static runtime `import` of `deferred/`, `integrations/`, or `*.lazy.*` modules
 * from initial-load boot-tier files (`bootstrap/`, `main.ts`, `index.ts`), allowing only
 * dynamic `await import(...)` (`RFC-001-LAZY-NON-ENTRY-ROUTES`, `no-static-deferred-import`).
 */
export const checkNoStaticDeferredImport = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
): string[] => {
  if (isTest || !BOOT_TIER_FILE_RE.test(relPath)) return [];

  const hits: string[] = [];

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || isTypeOnlyImport(ts, stmt)) continue;
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const spec = stmt.moduleSpecifier.text;
    if (!DEFERRED_SPECIFIER_RE.test(spec)) continue;

    const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
    hits.push(
      `${relPath}:${line}: [${NO_STATIC_DEFERRED_IMPORT_RULE.RFC_ID}] (${NO_STATIC_DEFERRED_IMPORT_RULE.CHECK_ID}) Static import of deferred/integration/lazy module "${spec}" from boot-tier file is forbidden; use dynamic await import() instead.`,
    );
  }

  return hits;
};
