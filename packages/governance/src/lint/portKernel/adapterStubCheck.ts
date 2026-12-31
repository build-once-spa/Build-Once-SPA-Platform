import type * as TsModule from 'typescript';

const ADAPTER_PATH_RE = /(?:^|\/)(?:packages\/backend-[^/]+\/src|adapters)\//;
const STUB_MSG_RE = /\b(?:not\s+implemented|not\s+supported|unsupported\s+operation)\b/i;
const STUB_CTOR_NAMES = new Set(['NotImplementedError', 'UnsupportedOperationError']);

const hasAllowComment = (sf: TsModule.SourceFile, pos: number): boolean => {
  const line = sf.getLineAndCharacterOfPosition(pos).line;
  if (line <= 0) return false;
  const lines = sf.text.split(/\r?\n/);
  const prev = lines[line - 1] ?? '';
  return /rfc-allow\s+RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL\s*:\s*\S+/.test(prev);
};

const isStubThrowExpression = (ts: typeof TsModule, expr: TsModule.Expression): boolean => {
  if (ts.isNewExpression(expr)) {
    const ctor = expr.expression.getText();
    if (STUB_CTOR_NAMES.has(ctor)) return true;

    if (ctor === 'Error' && expr.arguments?.length) {
      const first = expr.arguments[0];
      if (first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) {
        return STUB_MSG_RE.test(first.text);
      }
    }
  }

  return false;
};

/** Flags `NotImplemented` / `NotSupported` throw stubs in backend adapter modules. */
export const checkAdapterNotImplementedStubs = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): string[] => {
  const norm = relPath.replace(/\\/g, '/');
  if (!ADAPTER_PATH_RE.test(norm)) return [];

  const hits: string[] = [];
  const visit = (node: TsModule.Node): void => {
    if (ts.isThrowStatement(node) && node.expression && isStubThrowExpression(ts, node.expression)) {
      if (!hasAllowComment(sf, node.getStart(sf))) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        hits.push(
          `${norm}:${line}: [RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL] Adapter throws "${node.expression.getText(sf)}" stub instead of fulfilling the L0 port kernel or gating via capability flags.`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
