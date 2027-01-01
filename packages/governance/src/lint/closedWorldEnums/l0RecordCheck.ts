import type * as TsModule from 'typescript';
import type { ParsedSourceFile } from './types.ts';

const RULE_ID = 'RFC-001-TOTAL-COUPLED-REGISTRIES';
const MIN_DOMAIN_NAME_LEN = 4;

/** Closed-world domain descriptor (union or frozen enum-object). */
export interface ClosedDomain {
  readonly name: string;
  readonly values: ReadonlySet<string>;
}

const getLine = (sf: TsModule.SourceFile, node: TsModule.Node): number =>
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

const isOpenStringRecordType = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && node.typeName.text === 'Record') {
    const args = node.typeArguments;
    return Boolean(args && args.length === 2 && args[0]?.kind === ts.SyntaxKind.StringKeyword);
  }
  if (ts.isTypeLiteralNode(node)) {
    return node.members.some(
      (m) => ts.isIndexSignatureDeclaration(m) && m.parameters[0]?.type?.kind === ts.SyntaxKind.StringKeyword,
    );
  }
  return false;
};

const extractObjectKeys = (ts: typeof TsModule, obj: TsModule.ObjectLiteralExpression): string[] => {
  const keys: string[] = [];
  for (const prop of obj.properties) {
    if (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop) || ts.isMethodDeclaration(prop)) {
      const name = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
      if (name) keys.push(name);
    }
  }
  return keys;
};

const findMatchingDomain = (
  keys: readonly string[],
  declName: string | null,
  domains: readonly ClosedDomain[],
): ClosedDomain | null => {
  if (keys.length >= 2) {
    for (const d of domains) {
      const matched = keys.filter((k) => d.values.has(k)).length;
      if (matched >= 2 && matched * 2 >= keys.length) return d;
    }
  }
  if (declName) {
    const lower = declName.toLowerCase();
    for (const d of domains) {
      if (d.name.length >= MIN_DOMAIN_NAME_LEN && lower.includes(d.name.toLowerCase())) return d;
    }
  }
  return null;
};

/** Flags open `Record<string, ...>` or `{ [k: string]: ... }` keyed by a known closed-world domain. */
export const checkOpenRecordsInFile = (
  ts: typeof TsModule,
  file: ParsedSourceFile,
  domains: readonly ClosedDomain[],
  findings: string[],
): void => {
  if (domains.length === 0) return;

  const visit = (node: TsModule.Node): void => {
    if (isOpenStringRecordType(ts, node)) {
      const parent = node.parent;
      let declName: string | null = null;
      let objKeys: string[] = [];

      if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
        declName = parent.name.text;
        if (parent.initializer && ts.isObjectLiteralExpression(parent.initializer)) {
          objKeys = extractObjectKeys(ts, parent.initializer);
        }
      } else if ((ts.isParameter(parent) || ts.isPropertySignature(parent) || ts.isPropertyDeclaration(parent)) && ts.isIdentifier(parent.name)) {
        declName = parent.name.text;
        if (ts.isPropertyDeclaration(parent) && parent.initializer && ts.isObjectLiteralExpression(parent.initializer)) {
          objKeys = extractObjectKeys(ts, parent.initializer);
        }
      }

      const matched = findMatchingDomain(objKeys, declName, domains);
      if (matched) {
        findings.push(
          `${file.relPath}:${getLine(file.sf, node)}: [${RULE_ID}] Open Record<string, ...> is keyed by closed-world domain "${matched.name}"; use Record<${matched.name}, ...> for exhaustive type safety.`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(file.sf);
};
