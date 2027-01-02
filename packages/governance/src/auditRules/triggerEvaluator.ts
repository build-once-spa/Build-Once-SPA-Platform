import type { AuditRulesThresholds, AuditTriggerResult } from './types.ts';

/** Evaluates all Goodhart & anti-ceremony trigger signals against configured budgets. */
export const evaluateAuditTriggers = (params: {
  readonly thresholds: AuditRulesThresholds;
  readonly activeCount: number;
  readonly totalRubricWords: number;
  readonly maxSingleRubricWords: number;
  readonly oversizedRuleIds: readonly string[];
  readonly manifestBytes: number;
  readonly updatesSinceLastAudit: number;
  readonly missingExamplesRefRuleIds: readonly string[];
  readonly overlapRuleIds: readonly string[];
  readonly overlapCount: number;
}): readonly AuditTriggerResult[] => [
    {
      id: 'active-rules-budget',
      triggered: params.activeCount > params.thresholds.maxActiveRules,
      actual: params.activeCount,
      threshold: params.thresholds.maxActiveRules,
      message: `Active rules (${params.activeCount}) vs budget (${params.thresholds.maxActiveRules}).`,
    },
    {
      id: 'total-rubric-words',
      triggered: params.totalRubricWords > params.thresholds.maxTotalRubricWords,
      actual: params.totalRubricWords,
      threshold: params.thresholds.maxTotalRubricWords,
      message: `Total rubric words (${params.totalRubricWords}) vs budget (${params.thresholds.maxTotalRubricWords}).`,
    },
    {
      id: 'single-rubric-words',
      triggered: params.oversizedRuleIds.length > 0,
      actual: params.maxSingleRubricWords,
      threshold: params.thresholds.maxSingleRubricWords,
      message: `${params.oversizedRuleIds.length} rule(s) exceed ${params.thresholds.maxSingleRubricWords} rubric words (max ${params.maxSingleRubricWords}).`,
      affectedRuleIds: params.oversizedRuleIds,
    },
    {
      id: 'manifest-bytes',
      triggered: params.manifestBytes > params.thresholds.maxManifestBytes,
      actual: params.manifestBytes,
      threshold: params.thresholds.maxManifestBytes,
      message: `Manifest size (${params.manifestBytes} bytes) vs budget (${params.thresholds.maxManifestBytes} bytes).`,
    },
    {
      id: 'updates-since-last-audit',
      triggered: params.updatesSinceLastAudit > params.thresholds.maxUpdatesSinceLastAudit,
      actual: params.updatesSinceLastAudit,
      threshold: params.thresholds.maxUpdatesSinceLastAudit,
      message: `Updates since last audit (${params.updatesSinceLastAudit}) vs budget (${params.thresholds.maxUpdatesSinceLastAudit}).`,
    },
    {
      id: 'missing-examples-ref',
      triggered: params.thresholds.requireAllExamplesRef && params.missingExamplesRefRuleIds.length > 0,
      actual: params.missingExamplesRefRuleIds.length,
      threshold: params.thresholds.requireAllExamplesRef,
      message: `${params.missingExamplesRefRuleIds.length} active rule(s) missing examplesRef.`,
      affectedRuleIds: params.missingExamplesRefRuleIds,
    },
    {
      id: 'overlap-ceremony-clusters',
      triggered: params.overlapCount > 0,
      actual: params.overlapCount,
      threshold: 0,
      message: `Detected ${params.overlapCount} overlap/ceremony or waiver cluster(s).`,
      affectedRuleIds: params.overlapRuleIds,
    },
  ];
