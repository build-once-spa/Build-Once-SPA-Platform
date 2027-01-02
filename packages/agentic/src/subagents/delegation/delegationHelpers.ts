import type { TelemetryCostClass, TelemetryGateStatus } from '#agentic/observability/types';
import { redactText } from '#agentic/skills/miner/minerRedactor';
import {
  buildDelegationDenyResult,
  recordDelegationTelemetry,
  type DelegationTelemetryContext,
} from '../delegationGuards.ts';
import { parseChildReportJson, validateDelegationChildReport } from '../delegationReport.ts';
import { normalizeSubagentHarnessId } from '../subagentConfig.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from '../types/config.ts';
import type {
  DelegateTaskInput,
  DelegateTaskResult,
  DelegationEnvelope,
  HeadlessLaunchCommand,
} from '../types/delegation.ts';

/** Converts a subagent array or record into an ID-indexed map. */
export const toSubagentMap = (
  raw: Readonly<Record<string, ResolvedSubagentSpec>> | readonly ResolvedSubagentSpec[],
): ReadonlyMap<string, ResolvedSubagentSpec> => {
  return Array.isArray(raw) ? new Map(raw.map((item) => [item.id, item])) : new Map(Object.entries(raw));
};

/** Resolves the target delegation harness from input or adapter defaults. */
export const resolveDefaultHarness = (
  requested: string | undefined,
  adapters: readonly SubagentHarnessId[] | undefined,
): SubagentHarnessId | null => {
  return requested ? normalizeSubagentHarnessId(requested) : (adapters?.[0] ?? 'opencode');
};

/** Maps router cost class to telemetry cost class. */
export const resolveDelegationCostClass = (input: DelegateTaskInput, routeCost?: string): TelemetryCostClass => {
  if (input.costClass) return input.costClass;
  if (routeCost === 'C1_HOSTED_FREE') return 'C1';
  if (routeCost === 'C2_SUBSCRIPTION_INCLUDED') return 'C2';
  if (routeCost === 'C3_PAYG_METERED') return 'C3';
  return 'C0';
};

/** Validates headless execution output and returns the finalized `DelegateTaskResult`. */
export const finalizeDelegationExecution = (params: {
  readonly ctx: DelegationTelemetryContext;
  readonly spec: ResolvedSubagentSpec;
  readonly harness: SubagentHarnessId;
  readonly envelope: DelegationEnvelope;
  readonly launchCommand: HeadlessLaunchCommand;
  readonly execResult: { readonly exitCode: number; readonly stdout: string; readonly stderr: string };
}): DelegateTaskResult => {
  const { ctx, spec, harness, envelope, launchCommand, execResult } = params;
  if (execResult.exitCode !== 0) {
    const msg = redactText(`Headless ${harness} exited with code ${execResult.exitCode}: ${execResult.stderr || execResult.stdout}`).text.trim();
    return buildDelegationDenyResult(ctx, 'EXECUTION_FAILED', msg, {
      killSwitch: 'pass',
      depth: 'pass',
      zone1: 'pass',
      toolFloor: 'pass',
      execution: 'fail',
    }, {
      commandsRunCount: 1,
      envelope,
      launchCommand,
    });
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = parseChildReportJson(execResult.stdout);
  } catch (err: unknown) {
    return buildDelegationDenyResult(ctx, 'INVALID_CHILD_REPORT', err instanceof Error ? err.message : String(err), {
      killSwitch: 'pass',
      depth: 'pass',
      zone1: 'pass',
      toolFloor: 'pass',
      report: 'fail',
    }, {
      commandsRunCount: 1,
      envelope,
      launchCommand,
    });
  }

  const reportValidation = validateDelegationChildReport(parsedRaw, envelope);
  if (!reportValidation.ok || !reportValidation.report) {
    const gates: Record<string, TelemetryGateStatus> = {
      killSwitch: 'pass',
      depth: 'pass',
      zone1: reportValidation.code === 'ZONE_1_REQUEST_FORBIDDEN' ? 'fail' : 'pass',
      toolFloor: 'pass',
      report: 'fail',
    };
    return buildDelegationDenyResult(
      ctx,
      reportValidation.code ?? 'INVALID_CHILD_REPORT',
      reportValidation.error ?? 'Invalid child report.',
      gates,
      {
        commandsRunCount: 1,
        envelope,
        launchCommand,
      },
    );
  }

  const gateOutcomes: Record<string, TelemetryGateStatus> = {
    killSwitch: 'pass',
    depth: 'pass',
    zone1: 'pass',
    toolFloor: 'pass',
    report: reportValidation.report.status === 'pass' ? 'pass' : 'fail',
  };
  const telemetry = recordDelegationTelemetry(
    ctx,
    gateOutcomes,
    reportValidation.report.filesTouched.length,
    1,
    reportValidation.report.provenance.durationMs,
  );

  return {
    ok: true,
    dryRun: false,
    message: `Delegated "${spec.id}" on ${harness} (${reportValidation.report.status}).`,
    gateOutcomes,
    envelope,
    launchCommand,
    report: reportValidation.report,
    ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }),
    ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }),
  };
};
