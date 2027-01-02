import type { TelemetryGateStatus } from '../observability/types.ts';
import { evaluateMcpToolAccess } from '../toolFloor/toolFloorPolicy.ts';
import {
  buildDelegationDenyResult,
  recordDelegationTelemetry,
  type DelegationTelemetryContext,
} from './delegation/delegationTelemetry.ts';
import { isZone1ToolName } from './toolMapping.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from './types/config.ts';
import type { DelegateTaskInput, DelegationDenyCode } from './types/delegation.ts';

export { buildDelegationDenyResult, recordDelegationTelemetry, type DelegationTelemetryContext };

/** Evaluates pre-execution fail-closed guards (kill switch, depth, subagent, Zone 1, RFC-007 floor). */
export const evaluateDelegationGuards = (params: {
  readonly input: DelegateTaskInput;
  readonly spec?: ResolvedSubagentSpec;
  readonly harness: SubagentHarnessId | null;
  readonly maxDepth: number;
  readonly killSwitchActive: boolean;
}): { readonly ok: true } | { readonly ok: false; readonly code: DelegationDenyCode; readonly message: string; readonly gateOutcomes: Readonly<Record<string, TelemetryGateStatus>> } => {
  if (params.killSwitchActive) {
    return {
      ok: false,
      code: 'KILL_SWITCH_ACTIVE',
      message: 'Delegation blocked: AGENTIC_KILL_SWITCH=1 is active.',
      gateOutcomes: { killSwitch: 'fail' },
    };
  }

  const depth = params.input.depth ?? 1;
  if (!Number.isInteger(depth) || depth < 1 || depth > params.maxDepth) {
    return {
      ok: false,
      code: 'MAX_DEPTH_EXCEEDED',
      message: `Delegation depth ${String(depth)} exceeds maxDepth ${params.maxDepth}.`,
      gateOutcomes: { killSwitch: 'pass', depth: 'fail' },
    };
  }

  if (!params.spec) {
    return {
      ok: false,
      code: 'UNKNOWN_SUBAGENT',
      message: `Unknown subagent "${params.input.subagentId}".`,
      gateOutcomes: {
        killSwitch: 'pass',
        depth: 'pass',
        subagent: 'fail',
      },
    };
  }

  if (!params.harness) {
    return {
      ok: false,
      code: 'INVALID_HARNESS',
      message: `Unsupported delegation harness "${String(params.input.harness)}".`,
      gateOutcomes: {
        killSwitch: 'pass',
        depth: 'pass',
        subagent: 'fail',
      },
    };
  }

  if (Boolean(params.spec.canDelegate)) {
    return {
      ok: false,
      code: 'CAN_DELEGATE_FORBIDDEN',
      message: `Subagent "${params.spec.id}" has canDelegate enabled, which is forbidden.`,
      gateOutcomes: {
        killSwitch: 'pass',
        depth: 'pass',
        canDelegate: 'fail',
      },
    };
  }

  if (params.input.parentSubagentId && params.spec.parentAllowlist.length > 0 && !params.spec.parentAllowlist.includes(params.input.parentSubagentId)) {
    return {
      ok: false,
      code: 'PARENT_NOT_ALLOWED',
      message: `Parent "${params.input.parentSubagentId}" is not in "${params.spec.id}" parentAllowlist.`,
      gateOutcomes: {
        killSwitch: 'pass',
        depth: 'pass',
        parentAllowlist: 'fail',
      },
    };
  }

  const requestedTools = params.input.requestedTools ?? [];
  if (params.input.zone1Requested === true || requestedTools.some((t) => isZone1ToolName(t))) {
    return {
      ok: false,
      code: 'ZONE_1_FORBIDDEN',
      message: 'Zone 1 canonical mutations are forbidden in delegated subagents.',
      gateOutcomes: {
        killSwitch: 'pass',
        depth: 'pass',
        zone1: 'fail',
      },
    };
  }

  for (const toolName of requestedTools) {
    const decision = evaluateMcpToolAccess({ name: toolName }, params.spec.taskClass, { killSwitchActive: params.killSwitchActive });
    if (!decision.allowed) {
      const code: DelegationDenyCode = decision.reason === 'ZONE_1_HUMAN_APPROVAL_REQUIRED' ? 'ZONE_1_FORBIDDEN' : 'TOOL_FLOOR_DENIED';
      const gateOutcomes: Record<string, TelemetryGateStatus> = {
        killSwitch: 'pass',
        depth: 'pass',
        zone1: code === 'ZONE_1_FORBIDDEN' ? 'fail' : 'pass',
        toolFloor: 'fail',
      };
      return {
        ok: false,
        code,
        message: `Tool "${toolName}" denied by RFC-007 tool floor for "${params.spec.taskClass}" (${decision.reason}).`,
        gateOutcomes,
      };
    }
  }

  return { ok: true };
};
