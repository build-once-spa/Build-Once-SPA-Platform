import type * as TsModule from 'typescript';

const UI_PATH_RE = /(?:^|\/)(?:packages\/ui-[^/]+\/src|packages\/app-kit\/src)\//;
const IDENTITY_NAMES = new Set([
  'flavor',
  'backend',
  'backendId',
  'provider',
  'providerId',
  'adapterId',
]);
const PROVIDER_LITERALS = new Set([
  'jellyfin',
  'plex',
  'emby',
  'ott',
  'twitch',
  'mock',
  'netflix',
]);

const hasAllowComment = (sf: TsModule.SourceFile, pos: number): boolean => {
  const line = sf.getLineAndCharacterOfPosition(pos).line;
  if (line <= 0) return false;
  const lines = sf.text.split(/\r?\n/);
  const prev = lines[line - 1] ?? '';
  return /rfc-allow\s+RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL\s*:\s*\S+/.test(prev);
};

const readIdentityName = (ts: typeof TsModule, expr: TsModule.Expression): string | null => {
  if (ts.isIdentifier(expr) && IDENTITY_NAMES.has(expr.text)) return expr.text;
  if (ts.isPropertyAccessExpression(expr) && IDENTITY_NAMES.has(expr.name.text)) return expr.name.text;
  return null;
};

const readProviderLiteral = (ts: typeof TsModule, expr: TsModule.Expression): string | null => {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    const val = expr.text.trim().toLowerCase();
    return PROVIDER_LITERALS.has(val) ? expr.text : null;
  }
  return null;
};

const isEqOperator = (ts: typeof TsModule, kind: TsModule.SyntaxKind): boolean => (
  kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
  kind === ts.SyntaxKind.EqualsEqualsToken ||
  kind === ts.SyntaxKind.ExclamationEqualsToken
);

/** Flags provider-identity branching (`flavor`/`backend`/`providerId === 'jellyfin'`) in UI and app-kit layers. */
export const checkUiProviderBranching = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const norm = relPath.replace(/\\/g, '/');
  if (!UI_PATH_RE.test(norm)) return [];

  const hits: string[] = [];
  const report = (node: TsModule.Node, identity: string, literal: string): void => {
    if (hasAllowComment(sf, node.getStart(sf))) return;
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    hits.push(
      `${norm}:${line}: [RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL] UI/app-kit layer branches on provider identity (${identity} vs "${literal}"); dispatch on L0 capability or execution-boundary descriptors instead.`,
    );
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isBinaryExpression(node) && isEqOperator(ts, node.operatorToken.kind)) {
      const leftId = readIdentityName(ts, node.left);
      const rightLit = readProviderLiteral(ts, node.right);
      if (leftId && rightLit) report(node, leftId, rightLit);

      const rightId = readIdentityName(ts, node.right);
      const leftLit = readProviderLiteral(ts, node.left);
      if (rightId && leftLit) report(node, rightId, leftLit);
    } else if (ts.isSwitchStatement(node)) {
      const switchId = readIdentityName(ts, node.expression);
      if (switchId) {
        for (const clause of node.caseBlock.clauses) {
          if (!ts.isCaseClause(clause)) continue;
          const lit = readProviderLiteral(ts, clause.expression);
          if (lit) report(clause, switchId, lit);
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
