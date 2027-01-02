import type * as TsModule from 'typescript';

/** Context needed to evaluate core RFC-001 AST MUST rules on a single TypeScript file. */
export interface CoreAstCheckInput {
  readonly ts: typeof TsModule;
  readonly sf: TsModule.SourceFile;
  readonly text: string;
  readonly relPath: string;
  readonly inPlatform: boolean;
  readonly inSelectors: boolean;
  readonly inControllers: boolean;
  readonly isTest: boolean;
  readonly allowCast: boolean;
  readonly forbiddenImports: readonly string[];
}

const PLATFORM_NAV_PROPS: ReadonlySet<string> = new Set(['userAgent', 'platform', 'maxTouchPoints']);
const PLATFORM_VENDOR_GLOBALS: ReadonlySet<string> = new Set([
  'tizen',
  'webOS',
  'VIZIO',
  'Hisense',
]);

const matchesForbiddenImport = (specifier: string, forbidden: readonly string[]): boolean => {
  return forbidden.some((pkg) => specifier === pkg || specifier.startsWith(`${pkg}/`));
};

/** Collects core RFC-001 AST MUST violations (any, ts-ignore, double-cast, leaks, getState, empty catch, controller env, stubs). */
export const collectCoreAstViolations = (input: CoreAstCheckInput): string[] => {
  const { ts, sf, text, relPath, inPlatform, inSelectors, inControllers, isTest, allowCast, forbiddenImports } = input;
  const violations: string[] = [];

  if (/@ts-(?:ignore|expect-error|nocheck)\b/.test(text)) {
    violations.push(`${relPath}: forbidden ts suppression directive`);
  }

  if (!isTest) {
    const stubMatch = /^\s*(?:\/\/|\*)\s*TODO\s*:\s*(?:implement|fill\s+in|placeholder|add\s+implementation)\b/im.exec(text);
    if (stubMatch) {
      const stubLine = text.slice(0, stubMatch.index).split('\n').length;
      violations.push(`${relPath}:${stubLine}: unimplemented AI placeholder stub comment is forbidden (RFC-004 §3.6)`);
    }
  }

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      violations.push(`${relPath}:${line}: explicit any keyword is forbidden (RFC-001)`);
    }

    if (
      ts.isAsExpression(node) &&
      ts.isAsExpression(node.expression) &&
      node.expression.type.kind === ts.SyntaxKind.UnknownKeyword &&
      !allowCast
    ) {
      violations.push(`${relPath}:${line}: double cast \`as unknown as\` outside quarantined boundary`);
    }

    if (
      forbiddenImports.length > 0 &&
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      matchesForbiddenImport(node.moduleSpecifier.text, forbiddenImports)
    ) {
      violations.push(`${relPath}:${line}: forbidden framework import "${node.moduleSpecifier.text}"`);
    }

    if (!isTest && !inPlatform && ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      if (node.expression.text === 'navigator' && PLATFORM_NAV_PROPS.has(node.name.text)) {
        const msg =
          node.name.text === 'userAgent'
            ? `${relPath}:${line}: navigator.userAgent access outside platform/ (RFC-001 §4.1)`
            : `${relPath}:${line}: platform leak (navigator.${node.name.text}) outside platform/ (RFC-001 §4.1)`;
        violations.push(msg);
      } else if (node.expression.text === 'window' && PLATFORM_VENDOR_GLOBALS.has(node.name.text)) {
        violations.push(`${relPath}:${line}: platform leak (window.${node.name.text}) outside platform/ (RFC-001 §4.1)`);
      }
    }

    if (
      !isTest &&
      !inSelectors &&
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'getState' &&
      /store/i.test(node.expression.expression.getText(sf))
    ) {
      violations.push(`${relPath}:${line}: direct store.getState() read outside selectors/ (RFC-001 §7.3)`);
    }

    if (
      !isTest &&
      ts.isCatchClause(node) &&
      node.block.statements.length === 0 &&
      !/\/\/|\/\*/.test(text.slice(node.block.getStart(sf), node.block.getEnd()))
    ) {
      violations.push(`${relPath}:${line}: silent empty catch block is forbidden in prod code (RFC-001 §8.2)`);
    }

    if (
      !isTest &&
      inControllers &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'process' &&
      node.name.text === 'env'
    ) {
      violations.push(`${relPath}:${line}: direct process.env access inside controllers/ (RFC-001 §6.6)`);
    }

    if (
      !isTest &&
      ts.isThrowStatement(node) &&
      node.expression &&
      ts.isNewExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'Error' &&
      node.expression.arguments?.[0] &&
      ts.isStringLiteral(node.expression.arguments[0]) &&
      /^not\s+implemented\b/i.test(node.expression.arguments[0].text.trim())
    ) {
      violations.push(`${relPath}:${line}: unimplemented Not-implemented placeholder throw is forbidden (RFC-004 §3.6)`);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
};
