import type { RfcRuleTier } from '#rfc/types/score.ts';

/** Configurable multi-signal thresholds for Goodhart + anti-ceremony rule auditing. */
export interface AuditRulesThresholds {
  readonly maxActiveRules: number;
  readonly maxTotalRubricWords: number;
  readonly maxSingleRubricWords: number;
  readonly maxManifestBytes: number;
  readonly maxUpdatesSinceLastAudit: number;
  readonly requireAllExamplesRef: boolean;
}

/** Options accepted by `runAuditRules`. */
export interface AuditRulesOptions {
  readonly rootDir: string;
  readonly manifestPath?: string;
  readonly waiversPath?: string;
  readonly thresholds?: Partial<AuditRulesThresholds>;
  readonly updatesSinceLastAudit?: number;
  readonly failOnTrigger?: boolean;
  readonly proposalOut?: string;
  readonly markdownOut?: string;
}

/** Evaluation outcome for a single Goodhart/ceremony trigger signal. */
export interface AuditTriggerResult {
  readonly id: string;
  readonly triggered: boolean;
  readonly actual: number;
  readonly threshold: number | boolean;
  readonly message: string;
  readonly affectedRuleIds?: readonly string[];
}

/** Detected overlap or ceremony cluster among active manifest rules. */
export interface OverlapCluster {
  readonly id: string;
  readonly rfc: string;
  readonly kind: 'subsumed-should-must' | 'shared-keywords' | 'waiver-hotspot';
  readonly ruleIds: readonly string[];
  readonly sharedKeywords: readonly string[];
  readonly suggestedAction: 'consolidate' | 'promote-or-retire-should' | 'review-waiver-hotspot';
  readonly rationale: string;
}

/** Aggregated waiver hotspot entry from `.build-once/waivers.json`. */
export interface WaiverHotspot {
  readonly ruleId: string;
  readonly waiverCount: number;
  readonly sampleReasons: readonly string[];
}

/** Proposed rubric trim for a rule exceeding `maxSingleRubricWords`. */
export interface ProposedRuleTrim {
  readonly ruleId: string;
  readonly originalWords: number;
  readonly targetMaxWords: number;
  readonly trimmedRubric: string;
  readonly examplesRefPreserved: boolean;
}

/** Proposed consolidation or retirement for an overlap/ceremony cluster. */
export interface ProposedRuleConsolidation {
  readonly clusterId: string;
  readonly rfc: string;
  readonly targetRuleId: string;
  readonly retireOrMergeRuleIds: readonly string[];
  readonly action: OverlapCluster['suggestedAction'];
  readonly rationale: string;
  readonly examplesRefPreserved: boolean;
}

/** Deterministic, human-guarded proposed changeset (never auto-merged). */
export interface HumanGuardedChangesetProposal {
  readonly schemaVersion: '1.0';
  readonly humanGuarded: true;
  readonly autoMergeAllowed: false;
  readonly manifestVersion: string;
  readonly generatedFrom: string;
  readonly triggersFired: readonly string[];
  readonly rubricTrims: readonly ProposedRuleTrim[];
  readonly consolidations: readonly ProposedRuleConsolidation[];
  readonly missingExamplesRefRuleIds: readonly string[];
  readonly examplesRefIntegrityOk: boolean;
}

/** Summary counts across active/deprecated rules, tiers, enforcement modes, and budgets. */
export interface AuditRulesCounts {
  readonly totalRules: number;
  readonly activeRules: number;
  readonly deprecatedRules: number;
  readonly byTier: Readonly<Record<RfcRuleTier, number>>;
  readonly byEnforcement: {
    readonly static: number;
    readonly semantic: number;
  };
  readonly totalRubricWords: number;
  readonly maxSingleRubricWords: number;
  readonly missingExamplesRefCount: number;
  readonly staleOrUnauditedCount: number;
  readonly updatesSinceLastAudit: number;
}

/** Complete report returned by `runAuditRules`. */
export interface AuditRulesReport {
  readonly ok: boolean;
  readonly triggered: boolean;
  readonly manifestVersion: string;
  readonly manifestPath: string;
  readonly manifestBytes: number;
  readonly counts: AuditRulesCounts;
  readonly thresholds: AuditRulesThresholds;
  readonly triggers: readonly AuditTriggerResult[];
  readonly oversizedRubricRules: readonly {
    readonly id: string;
    readonly rubricWords: number;
    readonly examplesRef?: string;
  }[];
  readonly missingExamplesRefRuleIds: readonly string[];
  readonly overlapClusters: readonly OverlapCluster[];
  readonly waiverHotspots: readonly WaiverHotspot[];
  readonly proposal: HumanGuardedChangesetProposal;
}
