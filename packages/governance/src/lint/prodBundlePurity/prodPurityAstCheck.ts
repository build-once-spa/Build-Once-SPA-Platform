import type * as TsModule from 'typescript';

/** Default test/mock packages forbidden from non-test production source files. */
export const DEFAULT_FORBIDDEN_MOCK_PACKAGES: readonly string[] = [
  'msw',
  '@faker-js/faker',
  'vitest',
  'jest',
  'node:test',
];

const FORBIDDEN_SEGMENT_RE = /(?:^|\/)(?:__tests__|__fixtures__|__mocks__)(?:\/|$)/i;
const FORBIDDEN_SUFFIX_RE = /\.(?:test|spec|stories)\.[^/]+$|\.(?:test|spec|stories)$/i;
const FORBIDDEN_MOCK_NAME_RE = /(?:^|\/)[^/]+-(?:mock|conformance)(?:\.[^/]+)?$/i;

const globToRegex = (pattern: string): RegExp => {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\/|\*\*|\*/g, (tok) => (tok === '**/' ? '(?:.+/)?' : tok === '**' ? '.*' : '[^/]*'));
  return new RegExp(`^${escaped}$`);
};

/** Returns true when `relPath` matches any `allowMockImports` allowlist entry (prefix or glob). */
export const isMockImportAllowlisted = (relPath: string, allowMockImports: readonly string[]): boolean => {
  const normalized = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  for (const raw of allowMockImports) {
    const pattern = raw.trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!pattern) continue;
    if (normalized === pattern || normalized.startsWith(pattern.endsWith('/') ? pattern : `${pattern}/`)) return true;
    if (pattern.includes('*') && globToRegex(pattern).test(normalized)) return true;
  }
  return false;
};

/** Returns a human-readable reason if `specifier` is a forbidden test/mock import, or `null` when clean. */
const classifyForbiddenProdImport = (
  specifier: string,
  forbiddenPackages: readonly string[] = DEFAULT_FORBIDDEN_MOCK_PACKAGES,
): string | null => {
  const spec = specifier.trim();
  if (!spec) return null;

  for (const pkg of forbiddenPackages) {
    if (spec === pkg || spec.startsWith(`${pkg}/`)) {
      return `forbidden test/mock package "${pkg}"`;
    }
  }

  if (FORBIDDEN_SEGMENT_RE.test(spec)) {
    return `forbidden test/mock directory import "${spec}"`;
  }
  if (FORBIDDEN_SUFFIX_RE.test(spec)) {
    return `forbidden test/spec/story module import "${spec}"`;
  }
  if (FORBIDDEN_MOCK_NAME_RE.test(spec)) {
    return `forbidden mock/conformance module import "${spec}"`;
  }

  return null;
};

const getStringArg = (ts: typeof TsModule, node: TsModule.CallExpression): string | null => {
  const first = node.arguments[0];
  return first && ts.isStringLiteralLike(first) ? first.text : null;
};

/** Scans a single non-test TypeScript/JavaScript AST for forbidden test/mock imports. */
export const checkProdPurityAst = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  forbiddenPackages: readonly string[] = DEFAULT_FORBIDDEN_MOCK_PACKAGES,
): readonly string[] => {
  const hits: string[] = [];
  const pushHit = (node: TsModule.Node, reason: string): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    hits.push(`${relPath}:${line}: ${reason} in production source (RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE)`);
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && ts.isStringLiteralLike(node.moduleSpecifier)) {
      const reason = classifyForbiddenProdImport(node.moduleSpecifier.text, forbiddenPackages);
      if (reason) pushHit(node, reason);
    } else if (ts.isExportDeclaration(node) && !node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
      const reason = classifyForbiddenProdImport(node.moduleSpecifier.text, forbiddenPackages);
      if (reason) pushHit(node, reason);
    } else if (ts.isCallExpression(node)) {
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      const isDynImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      if (isRequire || isDynImport) {
        const spec = getStringArg(ts, node);
        const reason = spec ? classifyForbiddenProdImport(spec, forbiddenPackages) : null;
        if (spec && reason) pushHit(node, reason);
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
