import type { ConventionalTitleConfig } from '../types/changesetPolicy.ts';
import type { GovernanceConfig } from '../types/governance.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

/** Deduplicates string arrays when an override array is provided. */
export const dedupeStrings = (base: readonly string[], extra?: readonly string[]): readonly string[] => {
  if (!extra || extra.length === 0) return base;
  return [...new Set([...base, ...extra])];
};

const mergeConventionalTitle = (
  base: ResolvedGovernanceConfig['prPolicy']['conventionalTitle'],
  override?: boolean | ConventionalTitleConfig,
): ResolvedGovernanceConfig['prPolicy']['conventionalTitle'] => {
  if (override === undefined) return base;
  if (typeof override === 'boolean') return { ...base, enabled: override };

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    types: override.types ? [...override.types] : base.types,
    requireScope: override.requireScope ?? base.requireScope,
  };
};

/** Merges `changesetPolicy` / legacy `prPolicy` settings onto resolved defaults. */
export const mergePrPolicy = (
  base: ResolvedGovernanceConfig['prPolicy'],
  override?: GovernanceConfig['prPolicy'],
): ResolvedGovernanceConfig['prPolicy'] => {
  if (!override) return base;
  const maxLines = override.diffSizeBudget?.maxLines ?? base.diffSizeBudget.maxLines;

  return {
    templatePaths: override.templatePaths ?? base.templatePaths,
    requiredTemplateSections: override.requiredTemplateSections ?? base.requiredTemplateSections,
    requiredPrBodySections: override.requiredPrBodySections ?? base.requiredPrBodySections,
    requiredBodySectionsMode: override.requiredBodySectionsMode ?? override.bodySectionsMode ?? base.requiredBodySectionsMode,
    previewCommentMarker: override.previewCommentMarker ?? base.previewCommentMarker,
    previewRetentionDays: override.previewRetentionDays ?? base.previewRetentionDays,
    conventionalTitle: mergeConventionalTitle(base.conventionalTitle, override.conventionalTitle),
    diffSizeBudget: {
      mode: override.diffSizeBudget?.mode ?? base.diffSizeBudget.mode,
      warnLines: override.diffSizeBudget?.warnLines ?? base.diffSizeBudget.warnLines,
      ...(maxLines === undefined ? {} : { maxLines }),
      exemptLabels: dedupeStrings(base.diffSizeBudget.exemptLabels, override.diffSizeBudget?.exemptLabels),
      excludeGlobs: dedupeStrings(base.diffSizeBudget.excludeGlobs, override.diffSizeBudget?.excludeGlobs),
    },
    visualEvidence: {
      enabled: override.visualEvidence?.enabled ?? base.visualEvidence.enabled,
      mode: override.visualEvidence?.mode ?? base.visualEvidence.mode,
      uiGlobs: override.visualEvidence?.uiGlobs ?? base.visualEvidence.uiGlobs,
      excludeGlobs: dedupeStrings(base.visualEvidence.excludeGlobs, override.visualEvidence?.excludeGlobs),
      exemptLabels: dedupeStrings(base.visualEvidence.exemptLabels, override.visualEvidence?.exemptLabels),
      surfaces: override.visualEvidence?.surfaces ?? base.visualEvidence.surfaces,
      sharedUiGlobs: dedupeStrings(base.visualEvidence.sharedUiGlobs, override.visualEvidence?.sharedUiGlobs),
      dependencyManifestGlobs: dedupeStrings(base.visualEvidence.dependencyManifestGlobs, override.visualEvidence?.dependencyManifestGlobs),
      uiDependencyPatterns: dedupeStrings(base.visualEvidence.uiDependencyPatterns, override.visualEvidence?.uiDependencyPatterns),
      uiWorkflowGlobs: dedupeStrings(base.visualEvidence.uiWorkflowGlobs, override.visualEvidence?.uiWorkflowGlobs),
      requireVerifiedNoVisualChange: override.visualEvidence?.requireVerifiedNoVisualChange ?? base.visualEvidence.requireVerifiedNoVisualChange,
    },
    previewTesting: {
      enabled: override.previewTesting?.enabled ?? base.previewTesting.enabled,
      mode: override.previewTesting?.mode ?? base.previewTesting.mode,
      clientGlobs: override.previewTesting?.clientGlobs ?? base.previewTesting.clientGlobs,
      excludeGlobs: dedupeStrings(base.previewTesting.excludeGlobs, override.previewTesting?.excludeGlobs),
      exemptLabels: dedupeStrings(base.previewTesting.exemptLabels, override.previewTesting?.exemptLabels),
      requirePreviewUrl: override.previewTesting?.requirePreviewUrl ?? base.previewTesting.requirePreviewUrl,
      requireHappyPath: override.previewTesting?.requireHappyPath ?? base.previewTesting.requireHappyPath,
      requireSadPath: override.previewTesting?.requireSadPath ?? base.previewTesting.requireSadPath,
    },
    operationalChecklist: {
      enabled: override.operationalChecklist?.enabled ?? base.operationalChecklist.enabled,
      mode: override.operationalChecklist?.mode ?? base.operationalChecklist.mode,
    },
    publishSafety: {
      enabled: override.publishSafety?.enabled ?? base.publishSafety.enabled,
      forbiddenFiles: dedupeStrings(base.publishSafety.forbiddenFiles, override.publishSafety?.forbiddenFiles),
      forbiddenContentPatterns: dedupeStrings(base.publishSafety.forbiddenContentPatterns, override.publishSafety?.forbiddenContentPatterns),
    },
    ticketPolicy: {
      required: override.ticketPolicy?.required ?? base.ticketPolicy.required,
      mode: override.ticketPolicy?.mode ?? base.ticketPolicy.mode,
      closingKeywords: override.ticketPolicy?.closingKeywords ?? base.ticketPolicy.closingKeywords,
      exemptLabels: dedupeStrings(base.ticketPolicy.exemptLabels, override.ticketPolicy?.exemptLabels),
      exemptActors: dedupeStrings(base.ticketPolicy.exemptActors, override.ticketPolicy?.exemptActors),
      exemptBranches: dedupeStrings(base.ticketPolicy.exemptBranches, override.ticketPolicy?.exemptBranches),
      allowCrossRepo: override.ticketPolicy?.allowCrossRepo ?? base.ticketPolicy.allowCrossRepo,
    },
    staleBaseBranch: {
      enabled: override.staleBaseBranch?.enabled ?? base.staleBaseBranch.enabled,
      mode: override.staleBaseBranch?.mode ?? base.staleBaseBranch.mode,
      maxCommitsBehind: override.staleBaseBranch?.maxCommitsBehind ?? base.staleBaseBranch.maxCommitsBehind,
      maxMergeBaseAgeHours: override.staleBaseBranch?.maxMergeBaseAgeHours ?? base.staleBaseBranch.maxMergeBaseAgeHours,
      failOnConflict: override.staleBaseBranch?.failOnConflict ?? base.staleBaseBranch.failOnConflict,
    },
  };
};
