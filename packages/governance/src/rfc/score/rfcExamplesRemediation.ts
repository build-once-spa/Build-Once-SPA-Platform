import type { RfcRuleSpec, RfcScoreFinding } from '../types/score.ts';
import {
  createExamplesCache,
  resolveRuleExamples,
  type ExamplesResolutionContext,
  type ResolvedRuleExamples,
} from './rfcExamplesResolver.ts';

/** Enriches failing/flagged `rfc-score` findings with resolved Bad/Good remediation snippets. */
export const attachExampleRemediations = async (
  findings: readonly RfcScoreFinding[],
  rulesById: ReadonlyMap<string, RfcRuleSpec>,
  ctx: ExamplesResolutionContext,
): Promise<readonly RfcScoreFinding[]> => {
  if (findings.length === 0) return findings;

  const cache = ctx.cache ?? createExamplesCache();
  const sharedCtx: ExamplesResolutionContext = { ...ctx, cache };
  const resolvedByRule = new Map<string, ResolvedRuleExamples>();

  for (const finding of findings) {
    if (resolvedByRule.has(finding.ruleId)) continue;
    const rule = rulesById.get(finding.ruleId);
    if (!rule?.examplesRef) continue;
    resolvedByRule.set(finding.ruleId, await resolveRuleExamples(rule.examplesRef, rule.id, sharedCtx));
  }

  return findings.map((finding) => {
    const res = resolvedByRule.get(finding.ruleId);
    if (!res || !res.ok || (!res.badSnippet && !res.goodSnippet)) return finding;
    return {
      ...finding,
      exampleRemediation: {
        examplesRef: res.examplesRef,
        ...(res.badSnippet === undefined ? {} : { badSnippet: res.badSnippet }),
        ...(res.goodSnippet === undefined ? {} : { goodSnippet: res.goodSnippet }),
      },
    };
  });
};
