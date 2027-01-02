import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { isProtectedHarnessSettingsPath } from '#agentic/harnessConfig/protectedBoundary';
import { evaluateCheckpointGate } from '../checkpointGate.ts';
import { humanOnlyLabelsRule, prepushAndPrGateRule, zone1ApprovalGateRule } from './policyRules.ts';
import type { PreToolUseRequest, PreToolUseRule, PreToolUseRuleOutcome } from './types.ts';

/** Delegates pre-tool checkpoint triplet validation to `evaluateCheckpointGate`. */
export const checkpointGateRule: PreToolUseRule = {
  id: 'checkpoint-gate',
  description: 'Requires ordered Running:/Why:/Next: checkpoint markers before tool-using turns.',
  evaluate: (request: PreToolUseRequest): PreToolUseRuleOutcome | null => {
    const result = evaluateCheckpointGate({
      ...(request.assistantText === undefined ? {} : { assistantText: request.assistantText }),
      toolCalls: request.toolCalls ?? [request.event.toolName],
    });
    return result.decision === POLICY_VERDICT.DENY
      ? {
        decision: POLICY_VERDICT.DENY,
        code: result.code,
        reason: result.reason,
        ruleId: 'checkpoint-gate',
      }
      : null;
  },
};

/** Denies file writes targeting protected CLI/harness settings files (`isProtectedHarnessSettingsPath`). */
export const protectedPathRule: PreToolUseRule = {
  id: 'protected-path-guard',
  description: 'Blocks agent file writes to protected CLI/harness settings paths.',
  evaluate: (request: PreToolUseRequest): PreToolUseRuleOutcome | null => {
    if (request.event.kind !== 'file_write') return null;
    if (isProtectedHarnessSettingsPath(request.event.targetPath, request.protectedPaths ?? [])) {
      return {
        decision: POLICY_VERDICT.DENY,
        code: 'PROTECTED_PATH_FORBIDDEN',
        reason: `Denied write to protected harness settings path: ${request.event.targetPath}`,
        ruleId: 'protected-path-guard',
      };
    }
    return null;
  },
};

/** Default ordered PreToolUse rule pipeline. */
export const DEFAULT_PRE_TOOL_USE_RULES: readonly PreToolUseRule[] = [
  protectedPathRule,
  humanOnlyLabelsRule,
  zone1ApprovalGateRule,
  prepushAndPrGateRule,
  checkpointGateRule,
];
