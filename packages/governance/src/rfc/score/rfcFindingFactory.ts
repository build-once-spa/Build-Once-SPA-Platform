import { RFC_RULE_TIER, type RfcRuleTier } from './rfcRuleTierEnums.ts';
import type { RfcRuleEngine, RfcRuleSpec, RfcScoreFinding } from '../types/score.ts';

/** Input for building an `RfcScoreFinding` from a manifest `RfcRuleSpec` with optional overrides. */
interface CreateRfcFindingFromRuleInput {
  readonly rule: RfcRuleSpec;
  readonly file: string;
  readonly line: number;
  readonly message: string;
  readonly warnOnly: boolean;
  readonly engine?: RfcRuleEngine;
  readonly tier?: RfcRuleTier;
  readonly blocking?: boolean;
  readonly why?: string;
  readonly fixSuggestion?: string;
  readonly docUrl?: string;
  readonly penalty?: number;
}

/** Canonical 13-key factory for `RfcScoreFinding` diagnostics. */
export const createRfcFinding = (input: RfcScoreFinding): RfcScoreFinding => ({
  ruleId: input.ruleId,
  rfc: input.rfc,
  section: input.section,
  tier: input.tier,
  engine: input.engine,
  blocking: input.blocking,
  file: input.file,
  line: input.line,
  message: input.message,
  why: input.why,
  fixSuggestion: input.fixSuggestion,
  docUrl: input.docUrl,
  penalty: input.penalty,
  ...(input.exampleRemediation === undefined ? {} : { exampleRemediation: input.exampleRemediation }),
});

/** Builds an `RfcScoreFinding` from a manifest `RfcRuleSpec` and location/message context. */
export const createRfcFindingFromRule = (input: CreateRfcFindingFromRuleInput): RfcScoreFinding => {
  const tier = input.tier ?? input.rule.tier;
  return createRfcFinding({
    ruleId: input.rule.id,
    rfc: input.rule.rfc,
    section: input.rule.section,
    tier,
    engine: input.engine ?? input.rule.engine,
    blocking: input.blocking ?? (!input.warnOnly && tier === RFC_RULE_TIER.MUST),
    file: input.file,
    line: input.line,
    message: input.message,
    why: input.why ?? input.rule.why,
    fixSuggestion: input.fixSuggestion ?? input.rule.fixSuggestion,
    docUrl: input.docUrl ?? input.rule.docUrl,
    penalty: input.penalty ?? input.rule.weight,
  });
};
