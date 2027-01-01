import path from 'node:path';
import { AGENTIC_DEFAULTS } from '../config/defaults.ts';
import { appendSessionTelemetry } from '../observability/telemetryLedger.ts';
import type { SessionTelemetryRecord, TelemetryCostClass, TelemetryGateStatus } from '../observability/types.ts';
import { redactText } from '../skills/miner/minerRedactor.ts';
import { evaluateMcpToolAccess } from '../toolFloor/toolFloorPolicy.ts';
import { isZone1ToolName } from './toolMapping.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from './types/config.ts';
import type { DelegateTaskInput, DelegateTaskOptions, DelegateTaskResult, DelegationDenyCode } from './types/delegation.ts';

/** Sanitized telemetry context shared across allow and deny delegation paths. */
export interface DelegationTelemetryContext {
  readonly input: DelegateTaskInput;
  readonly options: DelegateTaskOptions;
  readonly rootDir: string;
  readonly env: NodeJS.ProcessEnv;
  readonly parentSessionId: string;
  readonly spec?: ResolvedSubagentSpec;
  readonly harness?: SubagentHarnessId;
  readonly modelId: string;
  readonly costClass: TelemetryCostClass;
  readonly dryRun: boolean;
}

const sanitizeTelemetryId = (value: string, fallback: string): string => {
  const cleaned = redactText(value).text.replace(/[\r\n]+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > 120 ? cleaned.slice(0, 120) : cleaned;
};

/** Records a secret-free delegation telemetry entry to the session ledger when enabled. */
export const recordDelegationTelemetry = (
  ctx: DelegationTelemetryContext,
  gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>,
  filesTouchedCount: number,
  commandsRunCount: number,
  durationMs?: number,
): { readonly record?: SessionTelemetryRecord; readonly ledgerPath?: string } => {
  if (ctx.options.recordTelemetry === false) return {};
  const repo = sanitizeTelemetryId(ctx.input.repo ?? (path.basename(ctx.rootDir) || 'unknown-repo'), 'unknown-repo');
  const toolId = sanitizeTelemetryId(
    `delegate:${ctx.harness ?? ctx.input.harness ?? AGENTIC_DEFAULTS.unknownValue}`,
    `delegate:${AGENTIC_DEFAULTS.unknownValue}`,
  );
  const modelId = sanitizeTelemetryId(ctx.modelId, 'default');
  const parentSessionId = sanitizeTelemetryId(ctx.parentSessionId, 'parent-unknown');

  const res = appendSessionTelemetry(
    {
      parentSessionId,
      repo,
      taskClass: ctx.spec?.taskClass ?? 'read-only-audit',
      toolId,
      modelId,
      costClass: ctx.costClass,
      toolsUsed: ['delegate_task'],
      filesTouchedCount,
      commandsRunCount,
      gateOutcomes,
      handbackCount: 0,
      ...(durationMs === undefined ? {} : { durationMs }),
    },
    {
      rootDir: ctx.rootDir,
      ...(ctx.options.ledgerPath === undefined ? {} : { ledgerPath: ctx.options.ledgerPath }),
      env: ctx.env,
      dryRun: ctx.dryRun,
      ...(ctx.options.now === undefined ? {} : { now: ctx.options.now }),
      ...(ctx.options.idFactory === undefined ? {} : { idFactory: ctx.options.idFactory }),
    },
  );
  return { record: res.record, ledgerPath: res.ledgerPath };
};

/** Builds a fail-closed denial response and records the failed gate outcome. */
export const buildDelegationDenyResult = (
  ctx: DelegationTelemetryContext,
  code: DelegationDenyCode,
  message: string,
  gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>,
  extras?: { readonly commandsRunCount?: number; readonly envelope?: DelegateTaskResult['envelope']; readonly launchCommand?: DelegateTaskResult['launchCommand'] },
): DelegateTaskResult => {
  const telemetry = recordDelegationTelemetry(ctx, gateOutcomes, 0, extras?.commandsRunCount ?? 0);
  return {
    ok: false,
    dryRun: ctx.dryRun,
    code,
    message,
    gateOutcomes,
    ...(extras?.envelope === undefined ? {} : { envelope: extras.envelope }),
    ...(extras?.launchCommand === undefined ? {} : { launchCommand: extras.launchCommand }),
    ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }),
    ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }),
  };
};

/** Evaluates pre-execution fail-closed guards (kill switch, depth, subagent, Zone 1, RFC-007 floor). */
export const evaluateDelegationGuards = (params: {
  readonly input: DelegateTaskInput;
  readonly spec?: ResolvedSubagentSpec;
  readonly harness: SubagentHarnessId | null;
  readonly maxDepth: number;
  readonly killSwitchActive: boolean;
}): { readonly ok: true } | { readonly ok: false; readonly code: DelegationDenyCode; readonly message: string; readonly gateOutcomes: Readonly<Record<string, TelemetryGateStatus>> } => {
  if (params.killSwitchActive) {
    return { ok: false, code: 'KILL_SWITCH_ACTIVE', message: 'Delegation blocked: AGENTIC_KILL_SWITCH=1 is active.', gateOutcomes: { killSwitch: 'fail' } };
  }

  const depth = params.input.depth ?? 1;
  if (!Number.isInteger(depth) || depth < 1 || depth > params.maxDepth) {
    return { ok: false, code: 'MAX_DEPTH_EXCEEDED', message: `Delegation depth ${String(depth)} exceeds maxDepth ${params.maxDepth}.`, gateOutcomes: { killSwitch: 'pass', depth: 'fail' } };
  }

  if (!params.spec) {
    return { ok: false, code: 'UNKNOWN_SUBAGENT', message: `Unknown subagent "${params.input.subagentId}".`, gateOutcomes: { killSwitch: 'pass', depth: 'pass', subagent: 'fail' } };
  }

  if (!params.harness) {
    return { ok: false, code: 'INVALID_HARNESS', message: `Unsupported delegation harness "${String(params.input.harness)}".`, gateOutcomes: { killSwitch: 'pass', depth: 'pass', subagent: 'fail' } };
  }

  if (Boolean(params.spec.canDelegate)) {
    return { ok: false, code: 'CAN_DELEGATE_FORBIDDEN', message: `Subagent "${params.spec.id}" has canDelegate enabled, which is forbidden.`, gateOutcomes: { killSwitch: 'pass', depth: 'pass', canDelegate: 'fail' } };
  }

  if (params.input.parentSubagentId && params.spec.parentAllowlist.length > 0 && !params.spec.parentAllowlist.includes(params.input.parentSubagentId)) {
    return { ok: false, code: 'PARENT_NOT_ALLOWED', message: `Parent "${params.input.parentSubagentId}" is not in "${params.spec.id}" parentAllowlist.`, gateOutcomes: { killSwitch: 'pass', depth: 'pass', parentAllowlist: 'fail' } };
  }

  const requestedTools = params.input.requestedTools ?? [];
  if (params.input.zone1Requested === true || requestedTools.some((t) => isZone1ToolName(t))) {
    return { ok: false, code: 'ZONE_1_FORBIDDEN', message: 'Zone 1 canonical mutations are forbidden in delegated subagents.', gateOutcomes: { killSwitch: 'pass', depth: 'pass', zone1: 'fail' } };
  }

  for (const toolName of requestedTools) {
    const decision = evaluateMcpToolAccess({ name: toolName }, params.spec.taskClass, { killSwitchActive: params.killSwitchActive });
    if (!decision.allowed) {
      const code: DelegationDenyCode = decision.reason === 'ZONE_1_HUMAN_APPROVAL_REQUIRED' ? 'ZONE_1_FORBIDDEN' : 'TOOL_FLOOR_DENIED';
      const gateOutcomes: Record<string, TelemetryGateStatus> = { killSwitch: 'pass', depth: 'pass', zone1: code === 'ZONE_1_FORBIDDEN' ? 'fail' : 'pass', toolFloor: 'fail' };
      return { ok: false, code, message: `Tool "${toolName}" denied by RFC-007 tool floor for "${params.spec.taskClass}" (${decision.reason}).`, gateOutcomes };
    }
  }

  return { ok: true };
};
