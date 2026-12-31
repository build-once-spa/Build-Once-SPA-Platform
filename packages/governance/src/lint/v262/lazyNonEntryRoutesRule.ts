import type * as TsModule from 'typescript';

const ROUTES_SEGMENT_RE = /(?:^|\/)routes\/([^/]+)(?:\/|$)/;
const DEFAULT_EAGER_ENTRY_ROUTES: readonly string[] = ['home'];
const SHARED_BARREL_ADVISORY_THRESHOLD = 6;

/** Result of checking `RFC-001-LAZY-NON-ENTRY-ROUTES` on a single SPA `src/app/` file. */
export interface LazyNonEntryRoutesResult {
  readonly hits: readonly string[];
  readonly advisories: readonly string[];
}

const isTypeOnlyImport = (ts: typeof TsModule, stmt: TsModule.ImportDeclaration): boolean => {
  const clause = stmt.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (!clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
    return clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((el) => el.isTypeOnly);
  }
  return false;
};

const isSpaAppFile = (relPath: string): boolean =>
  relPath.startsWith('src/app/') || relPath.includes('/src/app/');

/** Flags static eager imports of non-entry routes in SPA `src/app/` and warns when >6 dynamic loaders share one barrel (`RFC-001-LAZY-NON-ENTRY-ROUTES`). */
export const checkLazyNonEntryRoutes = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest: boolean,
  eagerEntryRoutes: readonly string[] = DEFAULT_EAGER_ENTRY_ROUTES,
): LazyNonEntryRoutesResult => {
  if (isTest || !isSpaAppFile(relPath)) return { hits: [], advisories: [] };

  const eagerSet = new Set(eagerEntryRoutes);
  const hits: string[] = [];
  const dynamicBarrelCounts = new Map<string, number>();

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || isTypeOnlyImport(ts, stmt)) continue;
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const spec = stmt.moduleSpecifier.text;
    const match = ROUTES_SEGMENT_RE.exec(spec);
    const routeName = match?.[1];
    if (!routeName || eagerSet.has(routeName)) continue;

    const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
    hits.push(
      `${relPath}:${line}: static import of non-entry route "${routeName}" ("${spec}") in src/app/ is forbidden; use dynamic import() (RFC-001-LAZY-NON-ENTRY-ROUTES)`,
    );
  }

  const visitDynamicImports = (node: TsModule.Node): void => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const spec = node.arguments[0].text;
      if (ROUTES_SEGMENT_RE.test(spec)) {
        dynamicBarrelCounts.set(spec, (dynamicBarrelCounts.get(spec) ?? 0) + 1);
      }
    }
    ts.forEachChild(node, visitDynamicImports);
  };
  visitDynamicImports(sf);

  const advisories: string[] = [];
  for (const [spec, count] of dynamicBarrelCounts) {
    if (count > SHARED_BARREL_ADVISORY_THRESHOLD) {
      advisories.push(
        `${relPath}: advisory: ${count} dynamic import() loaders share route barrel "${spec}" (> ${SHARED_BARREL_ADVISORY_THRESHOLD}); consider coalescing or splitting chunks (RFC-001-LAZY-NON-ENTRY-ROUTES)`,
      );
    }
  }

  return { hits, advisories };
};
