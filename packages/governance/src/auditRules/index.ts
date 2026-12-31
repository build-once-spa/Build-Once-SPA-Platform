export { runAuditRules } from './auditRulesEngine.ts';
export {
  DEFAULT_AUDIT_MANIFEST_PATH,
  DEFAULT_AUDIT_RULES_THRESHOLDS,
  DEFAULT_AUDIT_WAIVERS_PATH,
} from './defaults.ts';
export { detectOverlapClusters, extractRuleKeywords, loadWaiverHotspots } from './overlapAnalyzer.ts';
export { buildHumanGuardedProposal, countWords, formatAuditRulesMarkdown } from './proposalGenerator.ts';
export type {
  AuditRulesCounts,
  AuditRulesOptions,
  AuditRulesReport,
  AuditRulesThresholds,
  AuditTriggerResult,
  HumanGuardedChangesetProposal,
  OverlapCluster,
  ProposedRuleConsolidation,
  ProposedRuleTrim,
  WaiverHotspot,
} from './types.ts';
