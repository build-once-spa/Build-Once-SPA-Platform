import type { CircuitBreakerResult } from '../budget/types.ts';
import { evaluateHandoffHookDimensionIfApplicable } from './handoffStopHook.ts';
import {
  defaultAttributionCheck,
  defaultSecretPrivacyScan,
  defaultStagedLintCheck,
  runCircuitBreakerDimension,
} from './hookDimensions.ts';
import type {
  AgenticHookKind,
  AgenticHookReport,
  HookDimensionResult,
  HookScanContext,
  RunAgenticHookInput,
  TaggedHookFinding,
} from './types.ts';

/** Canonical hook lifecycle stages supported by `runAgenticHook`. */
export const AGENTIC_HOOK_KINDS: readonly AgenticHookKind[] = [
  'pre-commit',
  'pre-push',
  'pre-tool',
  'pr-check',
  'stop',
];

/** Type guard verifying whether a string is a supported `AgenticHookKind`. */
export const isAgenticHookKind = (value: string): value is AgenticHookKind => {
  return AGENTIC_HOOK_KINDS.some((kind) => kind === value);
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

  return {
    schemaVersion: '1.0',
    kind: input.kind,
    ok: exitCode === 0,
    exitCode,
    dimensions,
    findings,
    ...(circuitBreaker ? { circuitBreaker } : {}),
  };
};
