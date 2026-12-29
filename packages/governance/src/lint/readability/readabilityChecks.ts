import type * as TsModule from 'typescript';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import type { ReadabilityConfig } from '#config/types/governance.ts';
import { hasLeadingJsDoc, isObjectContractStatement } from './readabilityAstHelpers.ts';

const checkBlockDensity = (
  block: TsModule.Block,
  sf: TsModule.SourceFile,
  text: string,
  rel: string,
  limits: {
    maxBlockStatements: number;
    minStatementsForSpanCheck: number;
    maxBlockLines: number;
  },
  violations: string[],
): void => {
  const stmts = block.statements;
  if (stmts.length < limits.minStatementsForSpanCheck) return;

  let runStart = 0;

  const flushRun = (runEnd: number): void => {
    const count = runEnd - runStart + 1;
    if (count < limits.minStatementsForSpanCheck) return;

    const first = stmts[runStart];
    const last = stmts[runEnd];
    if (!first || !last) return;

    const startLine = sf.getLineAndCharacterOfPosition(first.getStart(sf)).line + 1;
    const endLine = sf.getLineAndCharacterOfPosition(last.getEnd()).line + 1;
    const span = endLine - startLine + 1;

    if (count >= limits.maxBlockStatements || span >= limits.maxBlockLines) {
      violations.push(
        `${rel}:${startLine}: dense statement block (${count} statements / ${span} lines without blank line; RFC-001 §7.5)`,
      );
    }
  };

  for (let i = 1; i < stmts.length; i += 1) {
    const prev = stmts[i - 1];
    const curr = stmts[i];
    if (!prev || !curr) continue;

    if (/\r?\n[ \t]*\r?\n/.test(text.slice(prev.getEnd(), curr.getStart(sf)))) {
      flushRun(i - 1);
      runStart = i;
    }
  }

  flushRun(stmts.length - 1);
};

/** Checks RFC-001 §7.5 semantic readability invariants on a non-test TypeScript module. */
export const checkSemanticReadability = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  rel: string,
  config?: ReadabilityConfig,
): string[] => {
  const defaults = DEFAULT_LINT_CONFIG.readability;
  const limits = {
    maxBlockStatements: config?.maxBlockStatements ?? defaults.maxBlockStatements,
    minStatementsForSpanCheck: config?.minStatementsForSpanCheck ?? defaults.minStatementsForSpanCheck,
    maxBlockLines: config?.maxBlockLines ?? defaults.maxBlockLines,
  };
  const requireJsDoc = config?.requireExportedJsDoc ?? defaults.requireExportedJsDoc;
  const violations: string[] = [];

  if (requireJsDoc) {
    for (const stmt of sf.statements) {
      const contractLabel = isObjectContractStatement(ts, stmt);
      if (!contractLabel || hasLeadingJsDoc(ts, text, stmt)) continue;

      const line = sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1;
      violations.push(
        `${rel}:${line}: exported ${contractLabel} missing descriptive JSDoc (RFC-001 §7.5)`,
      );
    }
  }

  const visitBlocks = (node: TsModule.Node): void => {
    if (ts.isBlock(node)) checkBlockDensity(node, sf, text, rel, limits, violations);
    ts.forEachChild(node, visitBlocks);
  };

  visitBlocks(sf);

  return violations;
};
