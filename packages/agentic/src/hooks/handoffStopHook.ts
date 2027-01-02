import fs from 'node:fs';
import path from 'node:path';
import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { checkHandoffLedger } from '../handoff/handoffLedgerCheck.ts';
import type { HandoffCheckInput, HandoffCheckReport } from '../handoff/types/ledger.ts';
import type { PreToolUseHookProtocol } from './preToolUse/types.ts';
import type { HookDimensionResult, HookFinding } from './types.ts';

/** Result returned by `evaluateHandoffStopHook` for agent Stop / pre-push staleness gates. */
export interface HandoffStopHookDecision {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly decision: 'allow' | 'block';
  readonly exitCode: 0 | 1;
  readonly code: 'HANDOFF_LEDGER_FRESH' | 'HANDOFF_LEDGER_STALE_OR_MISSING';
  readonly reason: string;
  readonly remediation: string;
  readonly report: HandoffCheckReport;
}

/** Evaluates `HANDOFF.md` + `HANDOFF.pdf` freshness as a non-ignorable agent Stop / pre-push gate. */
export const evaluateHandoffStopHook = (input: HandoffCheckInput): HandoffStopHookDecision => {
  const report = checkHandoffLedger({ ...input, strict: input.strict ?? true });
  const remediation = `Run: build-once-agentic handoff checkpoint --file "${report.handoffPath}"`;

  if (report.ok) {
    return {
      schemaVersion: '1.0',
      ok: true,
      decision: POLICY_VERDICT.ALLOW,
      exitCode: 0,
      code: 'HANDOFF_LEDGER_FRESH',
      reason: `Handoff ledger is fresh (lag=${report.lagMinutes ?? 0}m <= ${report.maxLagMinutes}m).`,
      remediation,
      report,
    };
  }

  const firstFinding = report.findings[0]?.message ?? 'Handoff ledger is stale or missing.';
  return {
    schemaVersion: '1.0',
    ok: false,
    decision: POLICY_VERDICT.BLOCK,
    exitCode: 1,
    code: 'HANDOFF_LEDGER_STALE_OR_MISSING',
    reason: `Blocked by RFC-006-HANDOFF-LEDGER: ${firstFinding}`,
    remediation,
    report,
  };
};

/** Formats a `HandoffStopHookDecision` for `stdin-json`, `opencode-plugin`, or `cli-wrapper` Stop hooks. */
export const formatHandoffStopHookDecision = (
  protocol: PreToolUseHookProtocol,
  decision: HandoffStopHookDecision,
): Readonly<Record<string, unknown>> => {
  if (decision.decision === POLICY_VERDICT.ALLOW) {
    return protocol === 'opencode-plugin' ? { allow: true, reason: decision.reason } : {};
  }

  return {
    decision: POLICY_VERDICT.BLOCK,
    code: decision.code,
    reason: `${decision.reason} ${decision.remediation}`,
    remediation: decision.remediation,
  };
};

/** Runs the `handoff-ledger` dimension check for `runAgenticHook` (`pre-push` / `stop`). */
export const runHandoffLedgerHookDimension = (
  rootDir: string,
  options: Omit<HandoffCheckInput, 'rootDir'> = {},
): HookDimensionResult => {
  const report = checkHandoffLedger({ rootDir, ...options });
  const findings: HookFinding[] = report.findings.map((f) => ({
    code: f.code,
    severity: f.severity,
    message: f.message,
    ...(f.path === undefined ? {} : { path: f.path }),
  }));

  return {
    dimension: 'handoff-ledger',
    ok: report.ok,
    exitCode: report.exitCode,
    summary: report.ok
      ? `Handoff ledger fresh (lag=${report.lagMinutes ?? 0}m <= ${report.maxLagMinutes}m).`
      : `Handoff ledger gate failed (${findings.length} finding(s)); run \`build-once-agentic handoff checkpoint\`.`,
    findings,
  };
};

const hasHandoffLedgerInScope = (rootDir: string, explicitHandoffPath?: string): boolean => {
  if (explicitHandoffPath !== undefined) return true;
  if (fs.existsSync(path.resolve(rootDir, 'HANDOFF.md'))) return true;
  return false;
};

/** Evaluates whether the `handoff-ledger` dimension should execute for a hook invocation. */
export const evaluateHandoffHookDimensionIfApplicable = async (
  kind: 'pre-commit' | 'pre-push' | 'pre-tool' | 'pr-check' | 'stop',
  rootDir: string,
  handoffLedger: Omit<HandoffCheckInput, 'rootDir'> | undefined,
  runner: ((ctx: { kind: typeof kind; rootDir: string; stagedFiles: readonly string[] }) => Promise<HookDimensionResult> | HookDimensionResult) | undefined,
): Promise<HookDimensionResult | null> => {
  const shouldRun = kind === 'stop'
    || (kind === 'pre-push' && (handoffLedger !== undefined || runner !== undefined || hasHandoffLedgerInScope(rootDir)));
  if (!shouldRun) return null;
  if (runner) return runner({ kind, rootDir, stagedFiles: [] });
  return runHandoffLedgerHookDimension(rootDir, { ...(kind === 'stop' ? { strict: true } : {}), ...handoffLedger });
};
