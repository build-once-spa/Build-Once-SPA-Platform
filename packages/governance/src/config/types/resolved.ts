import type { ResolvedTargetSpec, TypingStrictnessInput } from '#polyglot/types.ts';
import type { RepoScaffoldsConfig } from '#scaffolds/types/scaffold.ts';
import type { DeliveryMode, VerificationFloor } from '#tracker/types/verification.ts';
import type { GovernancePresetName } from './governance.ts';
import type { ResolvedAntiGolfConfig } from '#lint/readability/types.ts';
import type { PriorityScoreConfig, ProjectBoardSyncConfig } from './ticketSync.ts';
import type { ResolvedLintInvariantsV262Config } from '#lint/v262/types.ts';
import type { ResolvedLintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts';
import type { ResolvedLintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { ResolvedLintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts';
import type { ResolvedLintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts';
import type { ResolvedLintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
import type { ResolvedLintUxFloorConfig } from '#lint/uxFloor/types.ts';
import type { ResolvedLintPortKernelConfig } from '#lint/portKernel/types.ts';
import type { ResolvedLintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { ResolvedLintInlineUiCopyConfig } from '#lint/uiCopy/types.ts'; import type { ResolvedLintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { ResolvedLintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';
import type {
  ResolvedLintEmptyDirsConfig, ResolvedLintFunctionsConfig, ResolvedLintPlacementConfig,
  ResolvedLintSiblingPathsConfig, ResolvedLintStrictHygieneConfig,
} from './lintPolicy.ts';
import type {
  ResolvedAiContextConfig,
  ResolvedChangesetPolicyConfig,
  ResolvedWorkLogConfig,
} from './resolvedPolicies.ts';
import type { ResolvedLintStructureConfig } from './structurePolicy.ts';

/** Fully resolved governance configuration with every nested field guaranteed present. */
export interface ResolvedGovernanceConfig {
  readonly presets: readonly GovernancePresetName[];
  readonly target: ResolvedTargetSpec;
  readonly typingStrictness: TypingStrictnessInput;
  readonly lint: {
    readonly skipDirs: readonly string[];
    readonly allowedCastFiles: readonly string[];
    readonly forbiddenImports: readonly string[];
    readonly boundaryDirs: {
      readonly platform: readonly string[];
      readonly selectors: readonly string[];
      readonly controllers: readonly string[];
    };
    readonly readability: {
      readonly maxBlockStatements: number;
      readonly minStatementsForSpanCheck: number;
      readonly maxBlockLines: number;
      readonly requireExportedJsDoc: boolean;
      readonly antiGolf: ResolvedAntiGolfConfig;
    };
    readonly emptyDirs: ResolvedLintEmptyDirsConfig;
    readonly siblingPaths: ResolvedLintSiblingPathsConfig;
    readonly strictHygiene: ResolvedLintStrictHygieneConfig;
    readonly functions: ResolvedLintFunctionsConfig;
    readonly placement: ResolvedLintPlacementConfig;
    readonly structure: ResolvedLintStructureConfig;
    readonly invariants: ResolvedLintInvariantsV262Config;
    readonly zeroDepSharedContracts: ResolvedLintZeroDepSharedContractsConfig;
    readonly atomicHydrationAndRouteCommit: ResolvedLintAtomicHydrationConfig;
    readonly totalCoupledRegistries: ResolvedLintTotalCoupledRegistriesConfig;
    readonly closedWorldEnums: ResolvedLintClosedWorldEnumsConfig;
    readonly prodBundlePurity: ResolvedLintProdBundlePurityConfig;
    readonly uxFloor: ResolvedLintUxFloorConfig;
    readonly portKernel: ResolvedLintPortKernelConfig;
    readonly orphanDeferred: ResolvedLintOrphanDeferredConfig;
    readonly inlineUiCopy: ResolvedLintInlineUiCopyConfig; readonly configDefaults: ResolvedLintConfigDefaultsConfig;
    readonly regexDiscipline: ResolvedLintRegexDisciplineConfig;
  };
  readonly coverage: {
    readonly minLines: number;
    readonly minBranches: number;
    readonly minFuncs: number;
    readonly includes: readonly string[];
    readonly excludes: readonly string[];
    readonly tests: readonly string[];
    readonly isolatedTests: readonly string[];
    readonly polyglot: readonly string[];
  };
  readonly rfcScore: {
    readonly rfcRepo: string;
    readonly rfcRef: string;
    readonly rawBaseUrl: string;
    readonly manifestPath: string;
    readonly baseRef: string;
    readonly allFiles: boolean;
    readonly failUnder: number;
    readonly warnUnder: number;
    readonly failOnMust: boolean;
    readonly floatingRefs: readonly string[];
    readonly fetchTimeoutMs: number;
    readonly aiEndpoint: string;
    readonly aiModel: string;
    readonly sarifIn: readonly string[];
    readonly coverageIn: readonly string[];
    readonly lintersIn: readonly string[];
  };
  readonly prPolicy: ResolvedChangesetPolicyConfig;
  readonly changesetPolicy: ResolvedChangesetPolicyConfig;
  readonly repoHygiene: {
    readonly expectedHomepage?: string;
    readonly expectedHomepages: Readonly<Record<string, string>>;
    readonly forbiddenDescriptionTerms: readonly string[];
  };
  readonly ticketSync: {
    readonly apiBaseUrl: string;
    readonly graphqlUrl: string;
    readonly timeoutMs: number;
    readonly autoCloseParent: boolean;
    readonly idempotentProgressComment: boolean;
    readonly progressCommentMarker: string;
    readonly projectBoard?: ProjectBoardSyncConfig;
    readonly priorityScore?: PriorityScoreConfig;
    readonly driftAudit: {
      readonly lookbackDays: number;
      readonly maxOpenHoursAfterMerge: number;
      readonly ignoreRepos: readonly string[];
      readonly ignoreLabels: readonly string[];
      readonly repeatExemptionThreshold: number;
    };
  };
  readonly delivery: {
    readonly deliveryMode: DeliveryMode;
    readonly verification: {
      readonly floor: VerificationFloor;
      readonly preProdFloor: VerificationFloor;
      readonly postProdFloor: VerificationFloor;
      readonly ledgerCommentMarker: string;
    };
  };
  readonly workLog: ResolvedWorkLogConfig;
  readonly repoScaffolds?: RepoScaffoldsConfig;
  readonly docBudget: {
    readonly maxWords: number;
    readonly includeGlobs: readonly string[];
    readonly excludeGlobs: readonly string[];
  };
  readonly aiContext: ResolvedAiContextConfig;
}
