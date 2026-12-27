import type { ResolvedAiContextInstallConfig } from './contextInstallTypes.ts';
import type { ResolvedAiContextRulesConfig } from './contextRulesTypes.ts';
import type { ResolvedLintEmptyDirsConfig } from './emptyDirsPolicyTypes.ts';
import type { ResolvedLintSiblingPathsConfig } from './lintPolicyTypes.ts';
import type { ResolvedLintStrictHygieneConfig } from './strictLintPolicyTypes.ts';
import type { ResolvedLintStructureConfig } from './structurePolicyTypes.ts';
import type { ResolvedTargetSpec, TypingStrictnessInput } from '../polyglot/types.ts';
import type { VerificationFloor } from '../tracker/verificationLedger.ts';
import type { ContextBundleSectionConfig, ContextDuplicateIgnorePair } from './contextToolsTypes.ts';
import type { ResolvedContextCoverageConfig, ResolvedContextHooksConfig } from './contextVerificationTypes.ts';
import type { RepoScaffoldsConfig } from '../scaffolds/types.ts';
import type {
  AiContextTarget,
  GovernancePresetName,
  PriorityScoreConfig,
  ProjectBoardSyncConfig,
  VisualEvidenceSurfaceConfig,
} from './types.ts';

/** Fully normalized work-log baseline settings consumed by templates/gates. */
export interface ResolvedWorkLogConfig {
  readonly enabled: boolean;
  readonly verbosity: 'concise' | 'detailed';
  readonly delimiter: string;
  readonly requireScriptLinks: boolean;
}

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
    };
    readonly emptyDirs: ResolvedLintEmptyDirsConfig;
    readonly siblingPaths: ResolvedLintSiblingPathsConfig;
    readonly strictHygiene: ResolvedLintStrictHygieneConfig;
    readonly structure: ResolvedLintStructureConfig;
  };
  readonly coverage: {
    readonly minLines: number;
    readonly minBranches: number;
    readonly minFuncs: number;
    readonly includes: readonly string[];
    readonly excludes: readonly string[];
    readonly tests: readonly string[];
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
  };
  readonly prPolicy: {
    readonly templatePaths: readonly string[];
    readonly requiredTemplateSections: readonly string[];
    readonly requiredPrBodySections: readonly string[];
    readonly previewCommentMarker: string;
    readonly previewRetentionDays: number;
    readonly conventionalTitle: {
      readonly enabled: boolean;
      readonly types: readonly string[];
      readonly requireScope: boolean;
    };
    readonly diffSizeBudget: {
      readonly warnLines: number;
      readonly maxLines?: number;
      readonly exemptLabels: readonly string[];
      readonly excludeGlobs: readonly string[];
    };
    readonly visualEvidence: {
      readonly enabled: boolean;
      readonly uiGlobs: readonly string[];
      readonly excludeGlobs: readonly string[];
      readonly exemptLabels: readonly string[];
      readonly surfaces: readonly VisualEvidenceSurfaceConfig[];
      readonly sharedUiGlobs: readonly string[];
      readonly dependencyManifestGlobs: readonly string[];
      readonly uiDependencyPatterns: readonly string[];
      readonly uiWorkflowGlobs: readonly string[];
    };
    readonly previewTesting: {
      readonly enabled: boolean;
      readonly mode: 'warn' | 'error';
      readonly clientGlobs: readonly string[];
      readonly excludeGlobs: readonly string[];
      readonly exemptLabels: readonly string[];
      readonly requirePreviewUrl: boolean;
      readonly requireHappyPath: boolean;
      readonly requireSadPath: boolean;
    };
    readonly operationalChecklist: {
      readonly enabled: boolean;
      readonly mode: 'warn' | 'error';
    };
    readonly publishSafety: {
      readonly enabled: boolean;
      readonly forbiddenFiles: readonly string[];
      readonly forbiddenContentPatterns: readonly string[];
    };
    readonly ticketPolicy: {
      readonly required: boolean;
      readonly closingKeywords: readonly string[];
      readonly exemptLabels: readonly string[];
      readonly exemptActors: readonly string[];
      readonly exemptBranches: readonly string[];
      readonly allowCrossRepo: boolean;
    };
  };
  readonly changesetPolicy: ResolvedGovernanceConfig['prPolicy'];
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
  readonly aiContext: {
    readonly extends: readonly string[];
    readonly sourceDir: string;
    readonly coreFile: string;
    readonly modulesDir: string;
    readonly environmentFile: string;
    readonly targets: readonly AiContextTarget[];
    readonly budgets: { readonly alwaysLoadedBytes: number };
    readonly rfc: { readonly manifestPath?: string; readonly ref?: string };
    readonly handoff: {
      readonly path: string;
      readonly repos: readonly string[];
      readonly staleEnvDays: number;
    };
    readonly rules: ResolvedAiContextRulesConfig;
    readonly bundle: {
      readonly output: string;
      readonly header: string;
      readonly title: string;
      readonly sections: readonly ContextBundleSectionConfig[];
    } | null;
    readonly duplicates: {
      readonly roots: readonly string[];
      readonly extensions: readonly string[];
      readonly minWords: number;
      readonly jaccardThreshold: number;
      readonly ignorePairs: readonly ContextDuplicateIgnorePair[];
      readonly followSymlinks: boolean;
    } | null;
    readonly coverage: ResolvedContextCoverageConfig | null;
    readonly hooks: ResolvedContextHooksConfig | null;
    readonly install: ResolvedAiContextInstallConfig | null;
  };
}
