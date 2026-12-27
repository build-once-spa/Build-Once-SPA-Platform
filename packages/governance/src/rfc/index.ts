export { DEFAULT_RFC_SOURCE_CONFIG } from '../config/defaults/index.ts';
export { detectDependencyCycles } from './rfcCycleCheck.ts';
export type { DependencyCycleFinding } from './rfcCycleCheck.ts';
export {
  FALLBACK_RFC_MANIFEST,
  isFloatingGitRef,
  loadRfcManifest,
} from './rfcManifestLoader.ts';
export type { LoadedRfcManifest } from './rfcManifestLoader.ts';
export { validateProductSpecContract } from './rfcProductSpecCheck.ts';
export type {
  ProductSpecCheckOptions,
  ProductSpecCheckResult,
  ProductSpecViolation,
} from './rfcProductSpecCheck.ts';
export { auditRfcRuleReferences, formatRfcRuleMigrationMarkdown } from './rfcReferenceAudit.ts';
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
export {
  RFC_SCORE_COMMENT_MARKER,
  evaluateProductSpecFindings,
  formatRfcScoreMarkdown,
  formatRfcScoreSarif,
  runRfcAiAdvisory,
  runRfcScore,
} from './score/index.ts';
export type { RfcAiAdvisoryResult } from './score/index.ts';
export type {
  RfcBreakdownEntry,
  RfcFetchLike,
  RfcManifest,
  RfcManifestDiff,
  RfcManifestThresholds,
  RfcRuleAlias,
  RfcRuleDeprecation,
  RfcRuleEngine,
  RfcRuleFieldChange,
  RfcRuleLifecycle,
  RfcRuleLifecycleValidation,
  RfcRuleMigrationEntry,
  RfcRuleReferenceAudit,
  RfcRuleReferenceFinding,
  RfcRuleResolution,
  RfcRuleSpec,
  RfcRuleTier,
  RfcScoreFinding,
  RfcScoreOptions,
  RfcScoreReport,
  RfcScoreStatus,
} from './types/index.ts';
