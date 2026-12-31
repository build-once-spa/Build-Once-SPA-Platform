import fs from 'node:fs';
import path from 'node:path';
import { loadBudgetState, resolveBudgetStatePath } from '../budget/budgetState.ts';
import { DEFAULT_EFFICIENCY_BUDGET, evaluateCircuitBreaker } from '../budget/circuitBreaker.ts';
import type { CircuitBreakerResult, EfficiencyCounters } from '../budget/types.ts';
import { evaluateHandoffHookDimensionIfApplicable } from './handoffStopHook.ts';
import type {
  AgenticHookKind,
  AgenticHookReport,
  HookDimensionId,
  HookDimensionResult,
  HookFinding,
  HookScanContext,
  RunAgenticHookInput,
  TaggedHookFinding,
} from './types.ts';

/** Canonical hook lifecycle stages supported by `runAgenticHook`. */
export const AGENTIC_HOOK_KINDS: readonly AgenticHookKind[] = ['pre-commit', 'pre-push', 'pre-tool', 'pr-check', 'stop'];

const SECRET_RE = /(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const WORKSTATION_PATH_RE = /(?:^|[\s"'(=])\/(?:Users|home)\/[A-Za-z0-9._-]+/;

/** Type guard verifying whether a string is a supported `AgenticHookKind`. */
export const isAgenticHookKind = (value: string): value is AgenticHookKind => {
  return AGENTIC_HOOK_KINDS.some((kind) => kind === value);
};

const scanPrivacy = (content: string, sourcePath: string | undefined, findings: HookFinding[]): void => {
  const pathOpt = sourcePath === undefined ? {} : { path: sourcePath };
  if (SECRET_RE.test(content)) findings.push({ code: 'SECRET_TOKEN_DETECTED', severity: 'error', message: 'Detected potential secret token or private key material.', ...pathOpt });
  if (WORKSTATION_PATH_RE.test(content)) findings.push({ code: 'WORKSTATION_PATH_DETECTED', severity: 'error', message: 'Detected absolute workstation home path.', ...pathOpt });
};

const makeDim = (dimension: HookDimensionId, findings: HookFinding[], okSummary: string, skipped = false): HookDimensionResult => {
  const ok = findings.length === 0;
  return { dimension, ok, exitCode: ok ? 0 : 1, ...(skipped ? { skipped: true } : {}), summary: ok ? okSummary : `${dimension} found ${findings.length} issue(s).`, findings };
};

const defaultSecretPrivacyScan = (ctx: HookScanContext): HookDimensionResult => {
  const findings: HookFinding[] = [];
  if (ctx.diffText) scanPrivacy(ctx.diffText, 'diff', findings);
  for (const rel of ctx.stagedFiles) {
    const abs = path.resolve(ctx.rootDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) scanPrivacy(fs.readFileSync(abs, 'utf8'), rel, findings);
  }
  return makeDim('privacy-scan', findings, 'Privacy/secret scan clean.');
};

const defaultStagedLintCheck = (ctx: HookScanContext): HookDimensionResult => {
  if (ctx.stagedFiles.length === 0) return makeDim('staged-lint', [], 'No staged files supplied; staged-lint skipped.', true);
  const rootResolved = path.resolve(ctx.rootDir);
  const findings: HookFinding[] = [];
  for (const rel of ctx.stagedFiles) {
    const abs = path.resolve(rootResolved, rel);
    if (!abs.startsWith(`${rootResolved}${path.sep}`) && abs !== rootResolved) {
      findings.push({ code: 'STAGED_PATH_OUTSIDE_ROOT', severity: 'error', message: 'Staged file escapes rootDir.', path: rel });
    }
  }
  return makeDim('staged-lint', findings, `Staged lint verified ${ctx.stagedFiles.length} file(s).`);
};

const defaultAttributionCheck = (ctx: HookScanContext): HookDimensionResult => {
  if (ctx.commitMessage === undefined) return makeDim('attribution', [], 'No commit message supplied; attribution skipped.', true);
  const findings: HookFinding[] = [];
  if (ctx.commitMessage.trim().length === 0) {
    findings.push({ code: 'EMPTY_COMMIT_MESSAGE', severity: 'error', message: 'Commit message cannot be empty.' });
  } else {
    scanPrivacy(ctx.commitMessage, 'commit-message', findings);
  }
  return makeDim('attribution', findings, 'Attribution check passed.');
};

const runCircuitBreakerDimension = (input: RunAgenticHookInput): { dimension: HookDimensionResult; result: CircuitBreakerResult } => {
  const statePath = resolveBudgetStatePath(input.rootDir, input.statePath);
  const state = fs.existsSync(statePath) ? loadBudgetState(statePath) : undefined;
  const counters: EfficiencyCounters = input.counters ?? (state ? {
    ...(state.counters.tokens > 0 ? { tokens: state.counters.tokens } : {}),
    ...(state.counters.usd > 0 ? { usd: state.counters.usd } : {}),
    ...(state.counters.transcriptBytes > 0 ? { transcriptBytes: state.counters.transcriptBytes } : {}),
    toolCalls: state.counters.toolCalls,
    consecutiveRetries: state.counters.consecutiveRetries,
    subagentSpawns: state.counters.subagentSpawns,
  } : {});

  const windowExtension = input.windowExtension ?? state?.windowExtension;
  const result = evaluateCircuitBreaker(counters, input.budget ?? DEFAULT_EFFICIENCY_BUDGET, {
    ...(input.toolName === undefined ? {} : { toolName: input.toolName }),
    ...(windowExtension === undefined ? {} : { windowExtension }),
  });

  const findings: HookFinding[] = result.breached.map((b) => ({
    code: b.level === 'hard' ? 'EFFICIENCY_THRESHOLD_EXCEEDED' : 'EFFICIENCY_SOFT_WARN',
    severity: b.level === 'hard' && result.decision === 'block' ? 'error' : 'warn',
    message: `${b.dimension}=${b.actual} reached ${b.level} limit (${b.limit}).`,
  }));

  const dimension: HookDimensionResult = {
    dimension: 'circuit-breaker',
    ok: result.decision !== 'block',
    exitCode: result.exitCode,
    summary: result.stopAndAskPrompt ?? `Circuit breaker ${result.decision} (${result.code}).`,
    findings,
  };
  return { result, dimension };
};

/** Composes dimension-specific checks for `pre-commit`, `pre-push`, `pre-tool`, or `pr-check`. */
export const runAgenticHook = async (input: RunAgenticHookInput): Promise<AgenticHookReport> => {
  const ctx: HookScanContext = {
    kind: input.kind,
    rootDir: input.rootDir,
    stagedFiles: input.stagedFiles ?? [],
    ...(input.diffText === undefined ? {} : { diffText: input.diffText }),
    ...(input.commitMessage === undefined ? {} : { commitMessage: input.commitMessage }),
  };

  const dimensions: HookDimensionResult[] = [];
  let circuitBreaker: CircuitBreakerResult | undefined;
  if (input.kind !== 'pre-tool' && input.kind !== 'stop') {
    dimensions.push(await (input.runners?.secretPrivacyScan ?? defaultSecretPrivacyScan)(ctx));
    dimensions.push(await (input.runners?.stagedLintCheck ?? defaultStagedLintCheck)(ctx));

    if (input.kind === 'pre-push' || input.kind === 'pr-check') {
      dimensions.push(await (input.runners?.attributionCheck ?? defaultAttributionCheck)(ctx));
    }
  }

  const handoffDim = await evaluateHandoffHookDimensionIfApplicable(
    input.kind,
    input.rootDir,
    input.handoffLedger,
    input.runners?.handoffLedgerCheck,
  );
  if (handoffDim) dimensions.push(handoffDim);

  if (input.kind === 'pre-tool' || input.kind === 'pr-check') {
    const cb = runCircuitBreakerDimension(input);
    circuitBreaker = cb.result;
    dimensions.push(cb.dimension);
  }

  const findings: TaggedHookFinding[] = dimensions.flatMap((d) => d.findings.map((f) => ({ ...f, dimension: d.dimension })));
  const exitCode: 0 | 1 | 2 = dimensions.some((d) => d.exitCode === 2) ? 2 : dimensions.some((d) => !d.ok || d.exitCode === 1) ? 1 : 0;

  return { schemaVersion: '1.0', kind: input.kind, ok: exitCode === 0, exitCode, dimensions, findings, ...(circuitBreaker ? { circuitBreaker } : {}) };
};
