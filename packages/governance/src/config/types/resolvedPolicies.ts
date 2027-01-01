import type { VisualEvidenceSurfaceConfig } from './changesetPolicy.ts';
import type { ResolvedAiContextInstallConfig, ResolvedAiContextRulesConfig } from './contextRulesAndInstall.ts';
import type {
  ContextBundleSectionConfig,
  ContextDuplicateIgnorePair,
  ResolvedContextCoverageConfig,
  ResolvedContextHooksConfig,
} from './contextToolsAndVerify.ts';
import type { AiContextTarget } from './governance.ts';

/** Fully normalized work-log baseline settings consumed by templates/gates. */
export interface ResolvedWorkLogConfig {
  readonly enabled: boolean;
  readonly verbosity: 'concise' | 'detailed';
  readonly delimiter: string;
  readonly requireScriptLinks: boolean;
}

/** Fully normalized changeset/PR policy settings. */
export interface ResolvedChangesetPolicyConfig {
  readonly templatePaths: readonly string[];
  readonly requiredTemplateSections: readonly string[];
  readonly requiredPrBodySections: readonly string[];
  readonly requiredBodySectionsMode: 'warn' | 'error';
  readonly previewCommentMarker: string;
  readonly previewRetentionDays: number;
  readonly conventionalTitle: {
    readonly enabled: boolean;
    readonly mode: 'warn' | 'error';
    readonly types: readonly string[];
    readonly requireScope: boolean;
  };
  readonly diffSizeBudget: {
    readonly mode: 'warn' | 'error';
    readonly warnLines: number;
    readonly maxLines?: number;
    readonly exemptLabels: readonly string[];
    readonly excludeGlobs: readonly string[];
  };
  readonly visualEvidence: {
    readonly enabled: boolean;
    readonly mode: 'warn' | 'error';
    readonly uiGlobs: readonly string[];
    readonly excludeGlobs: readonly string[];
    readonly exemptLabels: readonly string[];
    readonly surfaces: readonly VisualEvidenceSurfaceConfig[];
    readonly sharedUiGlobs: readonly string[];
    readonly dependencyManifestGlobs: readonly string[];
    readonly uiDependencyPatterns: readonly string[];
    readonly uiWorkflowGlobs: readonly string[];
    readonly requireVerifiedNoVisualChange: boolean;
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
    readonly mode: 'warn' | 'error';
    readonly closingKeywords: readonly string[];
    readonly exemptLabels: readonly string[];
    readonly exemptActors: readonly string[];
    readonly exemptBranches: readonly string[];
    readonly allowCrossRepo: boolean;
  };
  readonly staleBaseBranch: {
    readonly enabled: boolean;
    readonly mode: 'warn' | 'error';
    readonly maxCommitsBehind: number;
    readonly maxMergeBaseAgeHours: number;
    readonly failOnConflict: boolean;
  };
}

/** Fully normalized `aiContext` configuration settings. */
export interface ResolvedAiContextConfig {
  readonly extends: readonly string[];
  readonly dedupeInheritedCore?: boolean;
  readonly sourceDir: string;
  readonly coreFile: string;
  readonly modulesDir: string;
  readonly environmentFile: string;
  readonly targets: readonly AiContextTarget[];
  readonly budgets: { readonly alwaysLoadedBytes: number };
  readonly rfc: { readonly manifestPath?: string; readonly ref?: string; readonly liveManifestSync?: boolean };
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
}
