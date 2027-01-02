import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { DEFAULT_PRE_TOOL_USE_RULES } from './guardRules.ts';
import type { PreToolUseDecision, PreToolUseRequest, PreToolUseRule } from './types.ts';

/** Evaluates a canonical `PreToolUseRequest` against an ordered list of pure policy rules. */
export const evaluatePreToolUse = (
  request: PreToolUseRequest,
  rules: readonly PreToolUseRule[] = DEFAULT_PRE_TOOL_USE_RULES,
): PreToolUseDecision => {
  const evaluatedRules: string[] = [];
  const warnings: string[] = [];

  for (const rule of rules) {
    evaluatedRules.push(rule.id);
    const outcome = rule.evaluate(request);
    if (outcome === null) continue;

    if (outcome.decision === POLICY_VERDICT.DENY) {
      return {
        schemaVersion: '1.0',
        ok: false,
        decision: POLICY_VERDICT.DENY,
        code: outcome.code,
        ruleId: outcome.ruleId,
        reason: outcome.reason,
        warnings,
        evaluatedRules,
      };
    }

    warnings.push(`[${outcome.code}] ${outcome.reason}`);
  }

  return {
    schemaVersion: '1.0',
    ok: true,
    decision: POLICY_VERDICT.ALLOW,
    code: 'ALLOWED',
    reason: `Allowed tool call (${request.event.kind}:${request.event.toolName}) after ${evaluatedRules.length} rule(s).`,
    warnings,
    evaluatedRules,
  };
};
