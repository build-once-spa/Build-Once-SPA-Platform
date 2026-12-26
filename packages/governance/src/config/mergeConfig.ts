import { resolveTargetSpec } from '../polyglot/targetMatrix.ts';
import { DEFAULT_DELIVERY_STATUS_MAPPING } from '../tracker/boardSyncPolicy.ts';
import { mergeAiContext } from './mergeAiContext.ts';
import { mergeWorkLogPolicy } from './mergeWorkLog.ts';
import type {
  ConventionalTitleConfig,
  GovernanceConfig,
  PriorityScoreConfig,
  ProjectBoardSyncConfig,
  ResolvedGovernanceConfig,
} from './types.ts';

function mergePriorityScore(
  base?: PriorityScoreConfig,
  override?: PriorityScoreConfig,
): PriorityScoreConfig | undefined {
  if (!base && !override) return undefined;
  const legacyNames = [...new Set([...(base?.legacyFieldNames ?? []), ...(override?.legacyFieldNames ?? [])])];

  return {
    ...base,
    ...override,
    ...(override?.legacyFieldNames ? { legacyFieldNames: legacyNames } : {}),
  };
}

function mergeProjectBoard(
  base?: ProjectBoardSyncConfig,
  override?: ProjectBoardSyncConfig,
): ProjectBoardSyncConfig | undefined {
  if (!base && !override) return undefined;
  const hasMapping = base?.statusMapping || override?.statusMapping;

  return {
    ...base,
    ...override,
    projectIds: override?.projectIds ?? base?.projectIds,
    ownerLogins: override?.ownerLogins ?? base?.ownerLogins,
    ...(hasMapping
      ? { statusMapping: { ...DEFAULT_DELIVERY_STATUS_MAPPING, ...base?.statusMapping, ...override?.statusMapping } }
      : {}),
  };
}

function dedupeStrings(base: readonly string[], extra?: readonly string[]): readonly string[] {
  if (!extra || extra.length === 0) return base;
  return [...new Set([...base, ...extra])];
}

function mergeConventionalTitle(
  base: ResolvedGovernanceConfig['prPolicy']['conventionalTitle'],
  override?: boolean | ConventionalTitleConfig,
): ResolvedGovernanceConfig['prPolicy']['conventionalTitle'] {
  if (override === undefined) return base;
  if (typeof override === 'boolean') return { ...base, enabled: override };

  return {
    enabled: override.enabled ?? base.enabled,
    types: override.types ? [...override.types] : base.types,
    requireScope: override.requireScope ?? base.requireScope,
  };
}

function mergeLint(
  base: ResolvedGovernanceConfig['lint'],
  override?: GovernanceConfig['lint'],
): ResolvedGovernanceConfig['lint'] {
  if (!override) return base;

  return {
    skipDirs: dedupeStrings(base.skipDirs, override.skipDirs),
    allowedCastFiles: dedupeStrings(base.allowedCastFiles, override.allowedCastFiles),
    forbiddenImports: dedupeStrings(base.forbiddenImports, override.forbiddenImports),
    boundaryDirs: {
      platform: override.boundaryDirs?.platform ?? base.boundaryDirs.platform,
      selectors: override.boundaryDirs?.selectors ?? base.boundaryDirs.selectors,
      controllers: override.boundaryDirs?.controllers ?? base.boundaryDirs.controllers,
    },
    readability: {
      maxBlockStatements: override.readability?.maxBlockStatements ?? base.readability.maxBlockStatements,
      minStatementsForSpanCheck: override.readability?.minStatementsForSpanCheck ?? base.readability.minStatementsForSpanCheck,
      maxBlockLines: override.readability?.maxBlockLines ?? base.readability.maxBlockLines,
      requireExportedJsDoc: override.readability?.requireExportedJsDoc ?? base.readability.requireExportedJsDoc,
    },
  };
}

function mergePrPolicy(
  base: ResolvedGovernanceConfig['prPolicy'],
  override?: GovernanceConfig['prPolicy'],
): ResolvedGovernanceConfig['prPolicy'] {
  if (!override) return base;

  return {
    templatePaths: override.templatePaths ?? base.templatePaths,
    requiredTemplateSections: override.requiredTemplateSections ?? base.requiredTemplateSections,
    requiredPrBodySections: override.requiredPrBodySections ?? base.requiredPrBodySections,
    previewCommentMarker: override.previewCommentMarker ?? base.previewCommentMarker,
    previewRetentionDays: override.previewRetentionDays ?? base.previewRetentionDays,
    conventionalTitle: mergeConventionalTitle(base.conventionalTitle, override.conventionalTitle),
    diffSizeBudget: {
      warnLines: override.diffSizeBudget?.warnLines ?? base.diffSizeBudget.warnLines,
      maxLines: override.diffSizeBudget?.maxLines ?? base.diffSizeBudget.maxLines,
      exemptLabels: dedupeStrings(base.diffSizeBudget.exemptLabels, override.diffSizeBudget?.exemptLabels),
      excludeGlobs: dedupeStrings(base.diffSizeBudget.excludeGlobs, override.diffSizeBudget?.excludeGlobs),
    },
    visualEvidence: {
      enabled: override.visualEvidence?.enabled ?? base.visualEvidence.enabled,
      uiGlobs: override.visualEvidence?.uiGlobs ?? base.visualEvidence.uiGlobs,
      excludeGlobs: dedupeStrings(base.visualEvidence.excludeGlobs, override.visualEvidence?.excludeGlobs),
      exemptLabels: dedupeStrings(base.visualEvidence.exemptLabels, override.visualEvidence?.exemptLabels),
      surfaces: override.visualEvidence?.surfaces ?? base.visualEvidence.surfaces,
      sharedUiGlobs: dedupeStrings(base.visualEvidence.sharedUiGlobs, override.visualEvidence?.sharedUiGlobs),
      dependencyManifestGlobs: dedupeStrings(base.visualEvidence.dependencyManifestGlobs, override.visualEvidence?.dependencyManifestGlobs),
      uiDependencyPatterns: dedupeStrings(base.visualEvidence.uiDependencyPatterns, override.visualEvidence?.uiDependencyPatterns),
      uiWorkflowGlobs: dedupeStrings(base.visualEvidence.uiWorkflowGlobs, override.visualEvidence?.uiWorkflowGlobs),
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
      closingKeywords: override.ticketPolicy?.closingKeywords ?? base.ticketPolicy.closingKeywords,
      exemptLabels: dedupeStrings(base.ticketPolicy.exemptLabels, override.ticketPolicy?.exemptLabels),
      exemptActors: dedupeStrings(base.ticketPolicy.exemptActors, override.ticketPolicy?.exemptActors),
      exemptBranches: dedupeStrings(base.ticketPolicy.exemptBranches, override.ticketPolicy?.exemptBranches),
      allowCrossRepo: override.ticketPolicy?.allowCrossRepo ?? base.ticketPolicy.allowCrossRepo,
    },
  };
}

/** Merges a partial governance config overlay onto a resolved baseline with array deduplication. */
export function mergeGovernanceConfig(
  base: ResolvedGovernanceConfig,
  override?: GovernanceConfig,
): ResolvedGovernanceConfig {
  if (!override) return base;

  const target = override.target
    ? resolveTargetSpec({
        language: override.target.language ?? base.target.language,
        runtime: override.target.runtime,
      })
    : base.target;
  const expectedHomepage =
    override.repoHygiene?.expectedHomepage ?? base.repoHygiene.expectedHomepage;
  const repoHygiene = {
    ...(expectedHomepage === undefined ? {} : { expectedHomepage }),
    expectedHomepages: {
      ...base.repoHygiene.expectedHomepages,
      ...(override.repoHygiene?.expectedHomepages ?? {}),
    },
    forbiddenDescriptionTerms: dedupeStrings(
      base.repoHygiene.forbiddenDescriptionTerms,
      override.repoHygiene?.forbiddenDescriptionTerms,
    ),
  };

  return {
    presets: override.presets ? [...new Set([...base.presets, ...override.presets])] : base.presets,
    target,
    typingStrictness: override.typingStrictness ?? base.typingStrictness,
    lint: mergeLint(base.lint, override.lint),
    coverage: {
      minLines: override.coverage?.minLines ?? base.coverage.minLines,
      minBranches: override.coverage?.minBranches ?? base.coverage.minBranches,
      minFuncs: override.coverage?.minFuncs ?? base.coverage.minFuncs,
      includes: override.coverage?.includes ?? base.coverage.includes,
      excludes: dedupeStrings(base.coverage.excludes, override.coverage?.excludes),
      tests: override.coverage?.tests ?? base.coverage.tests,
    },
    rfcScore: {
      rfcRepo: override.rfcScore?.rfcRepo ?? base.rfcScore.rfcRepo,
      rfcRef: override.rfcScore?.rfcRef ?? base.rfcScore.rfcRef,
      rawBaseUrl: override.rfcScore?.rawBaseUrl ?? base.rfcScore.rawBaseUrl,
      manifestPath: override.rfcScore?.manifestPath ?? base.rfcScore.manifestPath,
      baseRef: override.rfcScore?.baseRef ?? base.rfcScore.baseRef,
      failUnder: override.rfcScore?.failUnder ?? base.rfcScore.failUnder,
      warnUnder: override.rfcScore?.warnUnder ?? base.rfcScore.warnUnder,
      failOnMust: override.rfcScore?.failOnMust ?? base.rfcScore.failOnMust,
      floatingRefs: override.rfcScore?.floatingRefs ?? base.rfcScore.floatingRefs,
      fetchTimeoutMs: override.rfcScore?.fetchTimeoutMs ?? base.rfcScore.fetchTimeoutMs,
      aiEndpoint: override.rfcScore?.aiEndpoint ?? base.rfcScore.aiEndpoint,
      aiModel: override.rfcScore?.aiModel ?? base.rfcScore.aiModel,
    },
    prPolicy: mergePrPolicy(mergePrPolicy(base.prPolicy, override.prPolicy), override.changesetPolicy),
    changesetPolicy: mergePrPolicy(mergePrPolicy(base.changesetPolicy, override.prPolicy), override.changesetPolicy),
    repoHygiene,
    ticketSync: {
      apiBaseUrl: override.ticketSync?.apiBaseUrl ?? base.ticketSync.apiBaseUrl,
      graphqlUrl: override.ticketSync?.graphqlUrl ?? base.ticketSync.graphqlUrl,
      timeoutMs: override.ticketSync?.timeoutMs ?? base.ticketSync.timeoutMs,
      autoCloseParent: override.ticketSync?.autoCloseParent ?? base.ticketSync.autoCloseParent,
      idempotentProgressComment: override.ticketSync?.idempotentProgressComment ?? base.ticketSync.idempotentProgressComment,
      progressCommentMarker: override.ticketSync?.progressCommentMarker ?? base.ticketSync.progressCommentMarker,
      projectBoard: mergeProjectBoard(base.ticketSync.projectBoard, override.ticketSync?.projectBoard),
      priorityScore: mergePriorityScore(base.ticketSync.priorityScore, override.ticketSync?.priorityScore),
      driftAudit: {
        lookbackDays: override.ticketSync?.driftAudit?.lookbackDays ?? base.ticketSync.driftAudit.lookbackDays,
        maxOpenHoursAfterMerge: override.ticketSync?.driftAudit?.maxOpenHoursAfterMerge ?? base.ticketSync.driftAudit.maxOpenHoursAfterMerge,
        ignoreRepos: dedupeStrings(base.ticketSync.driftAudit.ignoreRepos, override.ticketSync?.driftAudit?.ignoreRepos),
        ignoreLabels: dedupeStrings(base.ticketSync.driftAudit.ignoreLabels, override.ticketSync?.driftAudit?.ignoreLabels),
        repeatExemptionThreshold:
          override.ticketSync?.driftAudit?.repeatExemptionThreshold ?? base.ticketSync.driftAudit.repeatExemptionThreshold,
      },
    },
    delivery: {
      verification: {
        floor: override.delivery?.verification?.floor ?? base.delivery.verification.floor,
        preProdFloor:
          override.delivery?.verification?.preProdFloor ??
          override.delivery?.verification?.floor ??
          base.delivery.verification.preProdFloor,
        postProdFloor:
          override.delivery?.verification?.postProdFloor ??
          override.delivery?.verification?.floor ??
          base.delivery.verification.postProdFloor,
        ledgerCommentMarker:
          override.delivery?.verification?.ledgerCommentMarker ??
          base.delivery.verification.ledgerCommentMarker,
      },
    },
    aiContext: mergeAiContext(base.aiContext, override.aiContext),
    workLog: mergeWorkLogPolicy(base.workLog, override.workLog),
    repoScaffolds: override.repoScaffolds ?? base.repoScaffolds,
    docBudget: {
      maxWords: override.docBudget?.maxWords ?? base.docBudget.maxWords,
      includeGlobs: override.docBudget?.includeGlobs ?? base.docBudget.includeGlobs,
      excludeGlobs: dedupeStrings(base.docBudget.excludeGlobs, override.docBudget?.excludeGlobs),
    },
  };
}
