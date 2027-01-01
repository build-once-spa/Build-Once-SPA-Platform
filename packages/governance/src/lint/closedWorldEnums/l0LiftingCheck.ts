import type * as TsModule from 'typescript';
import { DISCRIMINANT_PROP_NAMES, DOM_CALLEE_NAMES, EXEMPT_STANDARD_TOKENS } from './l0ExemptTokens.ts';
import { checkOpenRecordsInFile, type ClosedDomain } from './l0RecordCheck.ts';
import type { DiscoveredFrozenEnum, DiscoveredUnion, ParsedSourceFile } from './types.ts';

const RULE_ID = 'RFC-001-TOTAL-COUPLED-REGISTRIES';
const DISCRIMINANT_TOKEN_RE = /^[a-zA-Z][a-zA-Z0-9_.:/-]{1,63}$/;
const FILE_EXT_RE = /\.(?:[cm]?[jt]sx?|json|css|scss|html|md|svg|png|jpe?g|webp)$/i;
const MIN_CROSS_FILE_REPEATS = 2;

interface LiteralHit {
  readonly relPath: string;
  readonly line: number;
}

const isEqOperator = (ts: typeof TsModule, kind: TsModule.SyntaxKind): boolean =>
  kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
  kind === ts.SyntaxKind.EqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsToken;

const getStringLit = (ts: typeof TsModule, node: TsModule.Node | undefined): string | null =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;

const getLine = (sf: TsModule.SourceFile, node: TsModule.Node): number =>
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

/** Returns true when a string literal is a domain discriminant token rather than DOM/prose/path. */
const isDiscriminantToken = (value: string): boolean => {
  if (EXEMPT_STANDARD_TOKENS.has(value)) return false;
  if (!DISCRIMINANT_TOKEN_RE.test(value)) return false;
  if (value.includes('://') || value.startsWith('./') || value.startsWith('../') || value.startsWith('/')) return false;
  if (FILE_EXT_RE.test(value)) return false;
  return true;
};

const isFrozenOrDomContext = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return true;
  if (ts.isCallExpression(node)) {
    const callee = ts.isPropertyAccessExpression(node.expression)
      ? node.expression.name.text
      : ts.isIdentifier(node.expression)
        ? node.expression.text
        : null;
    if (callee && DOM_CALLEE_NAMES.has(callee)) return true;
    if (
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'Object' &&
      node.expression.name.text === 'freeze'
    ) {
      return true;
    }
  }
  return false;
};

const collectFileDiscriminants = (
  ts: typeof TsModule,
  file: ParsedSourceFile,
  knownCovered: ReadonlySet<string>,
  byLiteral: Map<string, LiteralHit[]>,
): void => {
  const record = (node: TsModule.Node, lit: string | null): void => {
    if (lit === null || knownCovered.has(lit) || !isDiscriminantToken(lit)) return;
    const list = byLiteral.get(lit) ?? [];
    list.push({ relPath: file.relPath, line: getLine(file.sf, node) });
    byLiteral.set(lit, list);
  };

  const visit = (node: TsModule.Node): void => {
    if (isFrozenOrDomContext(ts, node)) return;

    if (ts.isBinaryExpression(node) && isEqOperator(ts, node.operatorToken.kind)) {
      record(node.left, getStringLit(ts, node.left));
      record(node.right, getStringLit(ts, node.right));
    } else if (ts.isCaseClause(node)) {
      record(node.expression, getStringLit(ts, node.expression));
    } else if (ts.isPropertyAssignment(node)) {
      const propName = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null;
      if (propName && DISCRIMINANT_PROP_NAMES.has(propName)) {
        record(node.initializer, getStringLit(ts, node.initializer));
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(file.sf);
};

/**
 * Checks RFC-001 v2.87 L0 lifting invariants across non-test ASTs:
 * 1) Cross-file repeated discriminant string literals (`>= 2` files),
 * 2) Open `Record<string, ...>` keyed by a known closed-world union or frozen enum.
 */
export const checkL0LiteralLifting = (
  ts: typeof TsModule,
  parsedFiles: readonly ParsedSourceFile[],
  unions: readonly DiscoveredUnion[],
  frozenEnums: readonly DiscoveredFrozenEnum[],
): string[] => {
  const findings: string[] = [];
  const knownCovered = new Set<string>();
  const domains: ClosedDomain[] = [];

  for (const e of frozenEnums) {
    for (const v of e.values) knownCovered.add(v);
    domains.push({ name: e.derivedTypeNames[0] ?? e.objName, values: new Set(e.values) });
  }
  for (const u of unions) {
    domains.push({ name: u.typeName, values: new Set(u.literals) });
  }

  const byLiteral = new Map<string, LiteralHit[]>();
  for (const file of parsedFiles) {
    collectFileDiscriminants(ts, file, knownCovered, byLiteral);
    checkOpenRecordsInFile(ts, file, domains, findings);
  }

  for (const [lit, hits] of byLiteral.entries()) {
    const distinctFiles = new Set(hits.map((h) => h.relPath));
    const first = hits[0];
    if (distinctFiles.size < MIN_CROSS_FILE_REPEATS || !first) continue;
    const seenFiles = new Set<string>([first.relPath]);
    for (const hit of hits) {
      if (seenFiles.has(hit.relPath)) continue;
      seenFiles.add(hit.relPath);
      findings.push(
        `${hit.relPath}:${hit.line}: [${RULE_ID}] Cross-file discriminant literal "${lit}" (first seen at ${first.relPath}:${first.line}); lift to an L0 frozen enum-object.`,
      );
    }
  }

  return findings;
};
