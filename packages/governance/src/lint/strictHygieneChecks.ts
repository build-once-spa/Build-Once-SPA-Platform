import type * as TsModule from 'typescript';
import type { ResolvedLintStrictHygieneConfig } from '../config/types/lintPolicy.ts';
import { isLineAllowed } from '../rfc/rfcRuleEvaluator.ts';
import { isAllowedLintFile, matchesAnyFolder } from './lintPathUtils.ts';

/** Inputs passed to `checkStrictHygiene` for one non-test TypeScript module. */
export interface StrictHygieneFileInput {
  readonly ts: typeof TsModule;
  readonly sf: TsModule.SourceFile;
  readonly text: string;
  readonly lines: readonly string[];
  readonly relPath: string;
  readonly inPlatform: boolean;
  readonly allowCast: boolean;
  readonly policy: ResolvedLintStrictHygieneConfig;
}

const RAW_HEX_COLOR_RE =
  /(?:^|[:\s"'=,()])#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-fA-F-])/;
const INLINE_STYLE_RE = /\bstyle\s*=\s*["']/;

const isConstOrWideningOrDoubleCast = (
  ts: typeof TsModule,
  node: TsModule.AsExpression,
): boolean => {
  if (ts.isTypeReferenceNode(node.type) && ts.isIdentifier(node.type.typeName) && node.type.typeName.text === 'const') {
    return true;
  }
  if (node.type.kind === ts.SyntaxKind.UnknownKeyword) return true;

  return ts.isAsExpression(node.expression) && node.expression.type.kind === ts.SyntaxKind.UnknownKeyword;
};

const isCommentOnlyCatchAllowed = (
  text: string,
  sf: TsModule.SourceFile,
  node: TsModule.CatchClause,
  prevLine: string | undefined,
): boolean => {
  if (isLineAllowed('RFC-001-NO-EMPTY-CATCH', prevLine)) return true;

  const blockLines = text.slice(node.block.getStart(sf), node.block.getEnd()).split('\n');
  return blockLines.some((blockLine) => isLineAllowed('RFC-001-NO-EMPTY-CATCH', blockLine));
};

const checkUiTemplateLiteral = (
  node: TsModule.Node,
  input: StrictHygieneFileInput,
  isThemeFile: boolean,
  hits: string[],
): void => {
  const { ts, sf, relPath, lines, policy } = input;
  const isTextLiteral =
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node);
  if (!isTextLiteral) return;

  const baseLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const rawChunks = node.getText(sf).split('\n');

  for (let i = 0; i < rawChunks.length; i += 1) {
    const chunk = rawChunks[i] ?? '';
    const exactLine = baseLine + i;
    const prevLine = exactLine > 1 ? lines[exactLine - 2] : undefined;

    if (policy.noInlineStyles && INLINE_STYLE_RE.test(chunk) && !isLineAllowed('RFC-005-NO-INLINE-STYLES', prevLine)) {
      hits.push(`${relPath}:${exactLine}: inline style attribute inside UI template is forbidden (RFC-005-NO-INLINE-STYLES)`);
    }
    if (policy.noRawHexColors && !isThemeFile && RAW_HEX_COLOR_RE.test(chunk) && !isLineAllowed('RFC-005-THEME-TOKENS', prevLine)) {
      hits.push(`${relPath}:${exactLine}: raw #hex color literal outside theme/token file (RFC-005-THEME-TOKENS)`);
    }
  }
};

/** Runs configurable strict TypeScript, catch-block, platform-isolation, and UI-token AST checks. */
export const checkStrictHygiene = (input: StrictHygieneFileInput): string[] => {
  const { ts, sf, text, lines, relPath, inPlatform, allowCast, policy } = input;
  if (policy.mode === 'off') return [];
  if (isAllowedLintFile(relPath, new Set(policy.allowedFiles))) return [];

  const inUiDir = matchesAnyFolder(relPath, policy.uiDirs);
  const lowerRel = relPath.toLowerCase();
  const isThemeFile = policy.themeFilePatterns.some((pat) => lowerRel.includes(pat.toLowerCase()));
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const prevLine = line > 1 ? lines[line - 2] : undefined;

    if (policy.noNonNullAssertion && ts.isNonNullExpression(node) && !isLineAllowed('RFC-001-NO-NON-NULL', prevLine)) {
      hits.push(`${relPath}:${line}: non-null assertion \`!\` is forbidden outside tests (RFC-001-NO-NON-NULL)`);
    }

    if (
      policy.noUnsafeTypeAssertion &&
      !allowCast &&
      ts.isAsExpression(node) &&
      !isConstOrWideningOrDoubleCast(ts, node) &&
      !isLineAllowed('RFC-001-NO-UNSAFE-CAST', prevLine)
    ) {
      hits.push(`${relPath}:${line}: unvalidated \`as\` type assertion outside quarantined boundary (RFC-001-NO-UNSAFE-CAST)`);
    }

    if (policy.noCommentOnlyCatch && ts.isCatchClause(node) && node.block.statements.length === 0) {
      const hasComment = /\/\/|\/\*/.test(text.slice(node.block.getStart(sf), node.block.getEnd()));
      if (hasComment && !isCommentOnlyCatchAllowed(text, sf, node, prevLine)) {
        hits.push(`${relPath}:${line}: comment-only empty catch block requires structured recovery or rfc-allow reason (RFC-001-NO-EMPTY-CATCH)`);
      }
    }

    if (policy.noPlatformMatchMedia && !inPlatform && !isLineAllowed('RFC-001-ZERO-PLATFORM-LEAK', prevLine)) {
      const isWinMatchMedia =
        ts.isPropertyAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'window' &&
        node.name.text === 'matchMedia';
      const isGlobalMatchMedia =
        ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'matchMedia';
      if (isWinMatchMedia || isGlobalMatchMedia) {
        hits.push(`${relPath}:${line}: platform media query (matchMedia) outside platform/ (RFC-001-ZERO-PLATFORM-LEAK)`);
      }
    }

    if (inUiDir) checkUiTemplateLiteral(node, input, isThemeFile, hits);

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
