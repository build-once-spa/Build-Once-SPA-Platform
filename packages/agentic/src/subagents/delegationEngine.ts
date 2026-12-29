import crypto from 'node:crypto';
import { isAgenticKillSwitchEnvEnabled, resolveAgenticProcessEnv } from '../config/defaults.ts';
import type { TelemetryCostClass, TelemetryGateStatus } from '../observability/types.ts';
import { resolveAgentTarget } from '../router/resolveAgentTarget.ts';
import { redactText } from '../skills/miner/minerRedactor.ts';
import { buildDelegationEnvelope } from './delegationEnvelope.ts';
import {
  buildDelegationDenyResult,
  evaluateDelegationGuards,
  recordDelegationTelemetry,
  type DelegationTelemetryContext,
} from './delegationGuards.ts';
import { parseChildReportJson, validateDelegationChildReport } from './delegationReport.ts';
import { buildHeadlessLaunchCommand, runHeadlessDelegation } from './headlessLauncher.ts';
import { normalizeSubagentHarnessId } from './subagentConfig.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from './types/config.ts';
import type { DelegateTaskInput, DelegateTaskOptions, DelegateTaskResult } from './types/delegation.ts';

const toSubagentMap = (raw: Readonly<Record<string, ResolvedSubagentSpec>> | readonly ResolvedSubagentSpec[]): ReadonlyMap<string, ResolvedSubagentSpec> => {
  return Array.isArray(raw) ? new Map(raw.map((item) => [item.id, item])) : new Map(Object.entries(raw));
};

const resolveDefaultHarness = (requested: string | undefined, adapters: readonly SubagentHarnessId[] | undefined): SubagentHarnessId | null => {
  return requested ? normalizeSubagentHarnessId(requested) : (adapters?.[0] ?? 'opencode');
};

const resolveCostClass = (input: DelegateTaskInput, routeCost?: string): TelemetryCostClass => {
  if (input.costClass) return input.costClass;
  if (routeCost === 'C1_HOSTED_FREE') return 'C1';
  if (routeCost === 'C2_SUBSCRIPTION_INCLUDED') return 'C2';
  if (routeCost === 'C3_PAYG_METERED') return 'C3';
  return 'C0';
};

/** Fail-closed delegation engine enforcing depth, kill-switch, Zone 1, RFC-007 tool floor, and telemetry. */
export const delegateTask = async (input: DelegateTaskInput, options: DelegateTaskOptions): Promise<DelegateTaskResult> => {
  const env = options.env ?? resolveAgenticProcessEnv();
  const rootDir = options.rootDir ?? process.cwd();
  const dryRun = Boolean(input.dryRun);
  const killSwitchActive = options.killSwitchActive ?? isAgenticKillSwitchEnvEnabled(env);
  const parentSessionId = input.parentSessionId ?? (options.idFactory?.() ?? crypto.randomUUID());

  const spec = toSubagentMap(options.subagents).get(input.subagentId);
  const harness = resolveDefaultHarness(input.harness, options.delegation?.adapters);
  const route = spec ? resolveAgentTarget({ roleTier: spec.role, dataClassification: input.dataClassification ?? 'private-repo', taskClass: spec.taskClass }, { pools: {} }) : undefined;

  const ctx: DelegationTelemetryContext = {
    input,
    options,
    rootDir,
    env,
    parentSessionId,
    ...(spec === undefined ? {} : { spec }),
    ...(harness === null ? {} : { harness }),
    modelId: input.modelId ?? route?.selected?.id ?? 'default',
    costClass: resolveCostClass(input, route?.selected?.costClass),
    dryRun,
  };

  const guard = evaluateDelegationGuards({ input, ...(spec === undefined ? {} : { spec }), harness, maxDepth: options.delegation?.maxDepth ?? 1, killSwitchActive });
  if (!guard.ok) return buildDelegationDenyResult(ctx, guard.code, guard.message, guard.gateOutcomes);
  if (!spec || !harness) return buildDelegationDenyResult(ctx, 'UNKNOWN_SUBAGENT', 'Subagent resolution failed.', { subagent: 'fail' });

  const envelope = buildDelegationEnvelope({
    parentSessionId,
    spec,
    harness,
    depth: input.depth ?? 1,
    objective: input.objective,
    workspace: input.workspace ?? rootDir,
    ...(input.constraints === undefined ? {} : { constraints: input.constraints }),
    ...(input.changedPaths === undefined ? {} : { changedPaths: input.changedPaths }),
    ...(input.acceptanceChecks === undefined ? {} : { acceptanceChecks: input.acceptanceChecks }),
    ...(input.dataClassification === undefined ? {} : { dataClassification: input.dataClassification }),
  });
  const launchCommand = buildHeadlessLaunchCommand({ harness, spec, envelope, cwd: rootDir, ...(input.modelId === undefined ? {} : { modelId: input.modelId }) });

  if (dryRun) {
    const gateOutcomes: Record<string, TelemetryGateStatus> = { killSwitch: 'pass', depth: 'pass', zone1: 'pass', toolFloor: 'pass' };
    const telemetry = recordDelegationTelemetry(ctx, gateOutcomes, 0, 0);
    return { ok: true, dryRun: true, message: `Delegation dry-run ready for "${spec.id}" on ${harness}.`, gateOutcomes, envelope, launchCommand, ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }), ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }) };
  }

  const execResult = await runHeadlessDelegation(launchCommand, options.executor);
  if (execResult.exitCode !== 0) {
    const msg = redactText(`Headless ${harness} exited with code ${execResult.exitCode}: ${execResult.stderr || execResult.stdout}`).text.trim();
    return buildDelegationDenyResult(ctx, 'EXECUTION_FAILED', msg, { killSwitch: 'pass', depth: 'pass', zone1: 'pass', toolFloor: 'pass', execution: 'fail' }, { commandsRunCount: 1, envelope, launchCommand });
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = parseChildReportJson(execResult.stdout);
  } catch (err: unknown) {
    return buildDelegationDenyResult(ctx, 'INVALID_CHILD_REPORT', err instanceof Error ? err.message : String(err), { killSwitch: 'pass', depth: 'pass', zone1: 'pass', toolFloor: 'pass', report: 'fail' }, { commandsRunCount: 1, envelope, launchCommand });
  }

  const reportValidation = validateDelegationChildReport(parsedRaw, envelope);
  if (!reportValidation.ok || !reportValidation.report) {
    const gates: Record<string, TelemetryGateStatus> = { killSwitch: 'pass', depth: 'pass', zone1: reportValidation.code === 'ZONE_1_REQUEST_FORBIDDEN' ? 'fail' : 'pass', toolFloor: 'pass', report: 'fail' };
    return buildDelegationDenyResult(ctx, reportValidation.code ?? 'INVALID_CHILD_REPORT', reportValidation.error ?? 'Invalid child report.', gates, { commandsRunCount: 1, envelope, launchCommand });
  }

  const gateOutcomes: Record<string, TelemetryGateStatus> = { killSwitch: 'pass', depth: 'pass', zone1: 'pass', toolFloor: 'pass', report: reportValidation.report.status === 'pass' ? 'pass' : 'fail' };
  const telemetry = recordDelegationTelemetry(ctx, gateOutcomes, reportValidation.report.filesTouched.length, 1, reportValidation.report.provenance.durationMs);
  return { ok: true, dryRun: false, message: `Delegated "${spec.id}" on ${harness} (${reportValidation.report.status}).`, gateOutcomes, envelope, launchCommand, report: reportValidation.report, ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }), ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }) };
};
