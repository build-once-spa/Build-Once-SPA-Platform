import crypto from 'node:crypto';
import { isAgenticKillSwitchEnvEnabled, resolveAgenticProcessEnv } from '../config/defaults.ts';
import type { TelemetryGateStatus } from '../observability/types.ts';
import { resolveAgentTarget } from '../router/resolveAgentTarget.ts';
import {
  finalizeDelegationExecution,
  resolveDefaultHarness,
  resolveDelegationCostClass,
  toSubagentMap,
} from './delegation/delegationHelpers.ts';
import { buildDelegationEnvelope } from './delegationEnvelope.ts';
import {
  buildDelegationDenyResult,
  evaluateDelegationGuards,
  recordDelegationTelemetry,
  type DelegationTelemetryContext,
} from './delegationGuards.ts';
import { buildHeadlessLaunchCommand, runHeadlessDelegation } from './headlessLauncher.ts';
import type { DelegateTaskInput, DelegateTaskOptions, DelegateTaskResult } from './types/delegation.ts';

/** Fail-closed delegation engine enforcing depth, kill-switch, Zone 1, RFC-007 tool floor, and telemetry. */
export const delegateTask = async (input: DelegateTaskInput, options: DelegateTaskOptions): Promise<DelegateTaskResult> => {
  const env = options.env ?? resolveAgenticProcessEnv();
  const rootDir = options.rootDir ?? process.cwd();
  const dryRun = Boolean(input.dryRun);
  const killSwitchActive = options.killSwitchActive ?? isAgenticKillSwitchEnvEnabled(env);
  const parentSessionId = input.parentSessionId ?? (options.idFactory?.() ?? crypto.randomUUID());

  const spec = toSubagentMap(options.subagents).get(input.subagentId);
  const harness = resolveDefaultHarness(input.harness, options.delegation?.adapters);
  const route = spec
    ? resolveAgentTarget(
      {
        roleTier: spec.role,
        dataClassification: input.dataClassification ?? 'private-repo',
        taskClass: spec.taskClass,
      },
      { pools: {} },
    )
    : undefined;

  const ctx: DelegationTelemetryContext = {
    input,
    options,
    rootDir,
    env,
    parentSessionId,
    ...(spec === undefined ? {} : { spec }),
    ...(harness === null ? {} : { harness }),
    modelId: input.modelId ?? route?.selected?.id ?? 'default',
    costClass: resolveDelegationCostClass(input, route?.selected?.costClass),
    dryRun,
  };

  const guard = evaluateDelegationGuards({
    input,
    ...(spec === undefined ? {} : { spec }),
    harness,
    maxDepth: options.delegation?.maxDepth ?? 1,
    killSwitchActive,
  });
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
  const launchCommand = buildHeadlessLaunchCommand({
    harness,
    spec,
    envelope,
    cwd: rootDir,
    ...(input.modelId === undefined ? {} : { modelId: input.modelId }),
  });

  if (dryRun) {
    const gateOutcomes: Record<string, TelemetryGateStatus> = {
      killSwitch: 'pass',
      depth: 'pass',
      zone1: 'pass',
      toolFloor: 'pass',
    };
    const telemetry = recordDelegationTelemetry(ctx, gateOutcomes, 0, 0);
    return {
      ok: true,
      dryRun: true,
      message: `Delegation dry-run ready for "${spec.id}" on ${harness}.`,
      gateOutcomes,
      envelope,
      launchCommand,
      ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }),
      ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }),
    };
  }

  const execResult = await runHeadlessDelegation(launchCommand, options.executor);
  return finalizeDelegationExecution({
    ctx,
    spec,
    harness,
    envelope,
    launchCommand,
    execResult,
  });
};
