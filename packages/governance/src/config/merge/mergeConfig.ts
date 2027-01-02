import { resolveTargetSpec } from '#polyglot/targetMatrix.ts';
import { DEFAULT_DELIVERY_STATUS_MAPPING } from '#tracker/board/boardSyncPolicy.ts';
import type { GovernanceConfig } from '../types/governance.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';
import type { PriorityScoreConfig, ProjectBoardSyncConfig } from '../types/ticketSync.ts';
import { mergeAiContext } from './mergeAiContext.ts';
import { mergeLintConfig } from './mergeLint.ts';
import { dedupeStrings, mergePrPolicy } from './mergePrPolicy.ts';
import { mergeWorkLogPolicy } from './mergeWorkLog.ts';

const mergePriorityScore = (
  base?: PriorityScoreConfig,
  override?: PriorityScoreConfig,
): PriorityScoreConfig | undefined => {
  if (!base && !override) return undefined;
  const legacyNames = [...new Set([...(base?.legacyFieldNames ?? []), ...(override?.legacyFieldNames ?? [])])];

  return {
    ...base,
    ...override,
    ...(override?.legacyFieldNames ? { legacyFieldNames: legacyNames } : {}),
  };
};

const mergeProjectBoard = (
  base?: ProjectBoardSyncConfig,
  override?: ProjectBoardSyncConfig,
): ProjectBoardSyncConfig | undefined => {
  if (!base && !override) return undefined;
  const hasMapping = base?.statusMapping || override?.statusMapping;
  const projectIds = override?.projectIds ?? base?.projectIds;
  const ownerLogins = override?.ownerLogins ?? base?.ownerLogins;

  return {
    ...base,
    ...override,
    ...(projectIds === undefined ? {} : { projectIds }),
    ...(ownerLogins === undefined ? {} : { ownerLogins }),
    ...(hasMapping
      ? {
        statusMapping: {
          ...DEFAULT_DELIVERY_STATUS_MAPPING,
          ...base?.statusMapping,
          ...override?.statusMapping,
        }
      }
      : {}),
  };
};

/** Merges a partial governance config overlay onto a resolved baseline with array deduplication. */
export const mergeGovernanceConfig = (
  base: ResolvedGovernanceConfig,
  override?: GovernanceConfig,
): ResolvedGovernanceConfig => {
  if (!override) return base;

  const target = override.target
    ? resolveTargetSpec({ language: override.target.language ?? base.target.language, ...(override.target.runtime === undefined ? {} : { runtime: override.target.runtime }) })
    : base.target;
  const expectedHomepage = override.repoHygiene?.expectedHomepage ?? base.repoHygiene.expectedHomepage;
  const projectBoard = mergeProjectBoard(base.ticketSync.projectBoard, override.ticketSync?.projectBoard);
  const priorityScore = mergePriorityScore(base.ticketSync.priorityScore, override.ticketSync?.priorityScore);
  const repoScaffolds = override.repoScaffolds ?? base.repoScaffolds;

  return {
    presets: override.presets ? [...new Set([...base.presets, ...override.presets])] : base.presets,
    target,
    typingStrictness: override.typingStrictness ?? base.typingStrictness,
    lint: mergeLintConfig(base.lint, override.lint),
    coverage: {
      minLines: override.coverage?.minLines ?? base.coverage.minLines,
      minBranches: override.coverage?.minBranches ?? base.coverage.minBranches,
      minFuncs: override.coverage?.minFuncs ?? base.coverage.minFuncs,
      includes: override.coverage?.includes ?? base.coverage.includes,
      excludes: dedupeStrings(base.coverage.excludes, override.coverage?.excludes),
      tests: override.coverage?.tests ?? base.coverage.tests,
      isolatedTests: dedupeStrings(base.coverage.isolatedTests, override.coverage?.isolatedTests),
      polyglot: override.coverage?.polyglot ?? base.coverage.polyglot,
    },
    rfcScore: {
      rfcRepo: override.rfcScore?.rfcRepo ?? base.rfcScore.rfcRepo,
      rfcRef: override.rfcScore?.rfcRef ?? base.rfcScore.rfcRef,
      rawBaseUrl: override.rfcScore?.rawBaseUrl ?? base.rfcScore.rawBaseUrl,
      manifestPath: override.rfcScore?.manifestPath ?? base.rfcScore.manifestPath,
      baseRef: override.rfcScore?.baseRef ?? base.rfcScore.baseRef,
      allFiles: override.rfcScore?.allFiles ?? base.rfcScore.allFiles,
      failUnder: override.rfcScore?.failUnder ?? base.rfcScore.failUnder,
      warnUnder: override.rfcScore?.warnUnder ?? base.rfcScore.warnUnder,
      failOnMust: override.rfcScore?.failOnMust ?? base.rfcScore.failOnMust,
      floatingRefs: override.rfcScore?.floatingRefs ?? base.rfcScore.floatingRefs,
      fetchTimeoutMs: override.rfcScore?.fetchTimeoutMs ?? base.rfcScore.fetchTimeoutMs,
      aiEndpoint: override.rfcScore?.aiEndpoint ?? base.rfcScore.aiEndpoint, aiModel: override.rfcScore?.aiModel ?? base.rfcScore.aiModel,
      sarifIn: override.rfcScore?.sarifIn ?? base.rfcScore.sarifIn, coverageIn: override.rfcScore?.coverageIn ?? base.rfcScore.coverageIn, lintersIn: override.rfcScore?.lintersIn ?? base.rfcScore.lintersIn,
    },
    prPolicy: mergePrPolicy(mergePrPolicy(base.prPolicy, override.prPolicy), override.changesetPolicy),
    changesetPolicy: mergePrPolicy(mergePrPolicy(base.changesetPolicy, override.prPolicy), override.changesetPolicy),
    repoHygiene: {
      ...(expectedHomepage === undefined ? {} : { expectedHomepage }),
      expectedHomepages: {
        ...base.repoHygiene.expectedHomepages,
        ...(override.repoHygiene?.expectedHomepages ?? {}),
      },
      forbiddenDescriptionTerms: dedupeStrings(
        base.repoHygiene.forbiddenDescriptionTerms,
        override.repoHygiene?.forbiddenDescriptionTerms,
      ),
    },
    ticketSync: {
      apiBaseUrl: override.ticketSync?.apiBaseUrl ?? base.ticketSync.apiBaseUrl,
      graphqlUrl: override.ticketSync?.graphqlUrl ?? base.ticketSync.graphqlUrl,
      timeoutMs: override.ticketSync?.timeoutMs ?? base.ticketSync.timeoutMs,
      autoCloseParent: override.ticketSync?.autoCloseParent ?? base.ticketSync.autoCloseParent,
      idempotentProgressComment: override.ticketSync?.idempotentProgressComment ?? base.ticketSync.idempotentProgressComment,
      progressCommentMarker: override.ticketSync?.progressCommentMarker ?? base.ticketSync.progressCommentMarker,
      ...(projectBoard === undefined ? {} : { projectBoard }),
      ...(priorityScore === undefined ? {} : { priorityScore }),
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
      deliveryMode: override.delivery?.deliveryMode ?? base.delivery.deliveryMode,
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
    ...(repoScaffolds === undefined ? {} : { repoScaffolds }),
    docBudget: {
      maxWords: override.docBudget?.maxWords ?? base.docBudget.maxWords,
      includeGlobs: override.docBudget?.includeGlobs ?? base.docBudget.includeGlobs,
      excludeGlobs: dedupeStrings(base.docBudget.excludeGlobs, override.docBudget?.excludeGlobs),
    },
  };
};
