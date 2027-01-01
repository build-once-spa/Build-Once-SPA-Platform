export { detectDependencyCycles } from './rfcCycleCheck.ts';
export type { DependencyCycleFinding } from './rfcCycleCheck.ts';
export { FALLBACK_RFC_MANIFEST, isFloatingGitRef, loadRfcManifest } from './rfcManifestLoader.ts';
export type { LoadedRfcManifest } from './rfcManifestLoader.ts';
export { validateProductSpecContract } from './rfcProductSpecCheck.ts';
export type { ProductSpecCheckOptions, ProductSpecCheckResult, ProductSpecViolation } from './rfcProductSpecCheck.ts';
export { RFC_INLINE_LINKS_MODE, RFC_INLINE_LINK_VIOLATION_CODE, isRfcInlineLinkViolationCode, isRfcInlineLinksMode } from './rfcInlineLinksEnums.ts';
export { RFC_RULE_TIER, isRfcRuleTier } from './score/rfcRuleTierEnums.ts';
export type { RfcInlineLinkViolation, RfcInlineLinkViolationCode, RfcInlineLinksFileInput, RfcInlineLinksMode, RfcInlineLinksOptions, RfcInlineLinksResult } from './types/inlineLinks.ts';
export { INLINE_EXAMPLE_MAX_DISTANCE_LINES, checkRfcInlineLinks, checkRfcInlineLinksInContent } from './rfcInlineLinksCheck.ts';
export { auditRfcRuleReferences, formatRfcRuleMigrationMarkdown } from './rfcReferenceAudit.ts';
export {
  auditMechanicalRuleCoverage,
  formatMechanicalCoverageReport,
  type MechanicalCoverageAuditReport,
  type UncoveredMechanicalRule,
} from './mechanicalCoverageAudit.ts';
export { REGISTERED_AST_RULE_KEYS } from './rfcRuleMatcher.ts';
export {
  classifyAstViolation,
  collectComplianceFiles,
  evaluateNonAstRuleOnFile,
  matchesGlobPatterns,
  parseViolationLocation,
} from './rfcRuleEvaluator.ts';
export {
  buildRfcRuleMigrationMap,
  diffRfcManifests,
  resolveRfcRuleId,
  validateRfcRuleLifecycle,
} from './rfcRuleLifecycle.ts';
export { runRfcAiAdvisory } from './score/rfcAiAdvisory.ts';
export type { RfcAiAdvisoryResult } from './score/rfcAiAdvisory.ts';
export {
  extractRuleExampleSection,
  formatCompactExampleForPrompt,
  parseExamplesRef,
} from './score/rfcExamplesParser.ts';
export type { ExtractedRuleExample, ParsedExamplesRef } from './score/rfcExamplesParser.ts';
export { attachExampleRemediations } from './score/rfcExamplesRemediation.ts';
export {
  buildExamplesContext,
  createExamplesCache,
  resolveRuleExamples,
} from './score/rfcExamplesResolver.ts';
export type {
  ExamplesDocumentResult,
  ExamplesResolutionContext,
  ResolvedRuleExamples,
} from './score/rfcExamplesResolver.ts';
export { runRfcScore } from './score/rfcScoreEngine.ts';
export { RFC_SCORE_COMMENT_MARKER, formatRfcScoreMarkdown, formatRfcScoreSarif } from './score/rfcScoreFormatters.ts';
export { evaluateProductSpecFindings } from './score/rfcScoreMetrics.ts';
export type {
  RfcManifestDiff,
  RfcRuleAlias,
  RfcRuleDeprecation,
  RfcRuleFieldChange,
  RfcRuleLifecycle,
  RfcRuleLifecycleValidation,
  RfcRuleMigrationEntry,
  RfcRuleReferenceAudit,
  RfcRuleReferenceFinding,
  RfcRuleResolution,
} from './types/lifecycle.ts';
export type {
  RfcBreakdownEntry,
  RfcFetchLike,
  RfcManifest,
  RfcManifestThresholds,
  RfcRuleEngine,
  RfcRuleSpec,
  RfcRuleTier,
  RfcScoreFinding,
  RfcScoreOptions,
  RfcScoreReport,
  RfcScoreStatus,
} from './types/score.ts';
