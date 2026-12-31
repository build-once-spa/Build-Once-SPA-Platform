import type {
  RepoBuildOnceDeliveryScaffoldConfig,
  RepoNpmPublishScaffoldConfig,
  RepoPrFastGatesScaffoldConfig,
  RepoPrPolicyScaffoldConfig,
  RepoRfcComplianceScaffoldConfig,
} from './delivery.ts';

/** Configuration for generating `.github/workflows/pr-merge-gate.yml`. */
export interface RepoMergeGateScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly reusableRef?: string;
  readonly configPath?: string;
  readonly nodeVersionFile?: string;
  readonly nodeVersion?: string;
  readonly runInstall?: boolean;
  readonly typecheckCommand?: string;
  readonly lintCommand?: string;
  readonly buildCommand?: string;
  readonly postBuildCommand?: string;
  readonly testCommand?: string;
  readonly extraCommand?: string;
  readonly parallelCheckScripts?: string;
  readonly parallelTestScripts?: string;
  readonly uploadArtifactName?: string;
  readonly uploadArtifactPath?: string;
  readonly uploadArtifactRetentionDays?: number;
  readonly runQualityCheck?: boolean;
  readonly runPrGate?: boolean;
  readonly requireTicket?: boolean;
  readonly govCli?: string;
}

/** Configuration for generating `.github/workflows/ticket-sync.yml`. */
export interface RepoTicketSyncScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly reusableRef?: string;
  readonly nodeVersionFile?: string;
  readonly nodeVersion?: string;
  readonly runInstall?: boolean;
  readonly govCli?: string;
  readonly includeParentRollup?: boolean;
  readonly includePrDelivery?: boolean;
  readonly deliveryMode?: 'live-verified' | 'merge-terminal';
}

/** Configuration for generating a repo-specific `.github/workflows/verify.yml`. */
export interface RepoVerifyWorkflowScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly name?: string;
  readonly nodeVersion?: string;
  readonly activateGitHooks?: boolean;
  readonly verifyCommand?: string;
  readonly docBudgetCommand?: string;
}

/** Configuration for preview-cleanup caller workflows (`#236` closed-event + concurrency guard). */
export interface RepoPreviewCleanupScaffoldConfig {
  readonly enabled?: boolean;
  readonly provider: 'firebase-hosting' | 'aws-s3-cloudfront';
  readonly path?: string;
  readonly reusableRef?: string;
  readonly gcpProjectId?: string;
  readonly firebaseSiteId?: string;
  readonly distDir?: string;
  readonly buildCommand?: string;
  readonly deployCli?: string;
  readonly govCli?: string;
}

/** Workflow scaffold specifications configured under `repoScaffolds.workflows`. */
export interface RepoWorkflowsScaffoldConfig {
  readonly mergeGate?: RepoMergeGateScaffoldConfig;
  readonly prFastGates?: RepoPrFastGatesScaffoldConfig;
  readonly prPolicy?: RepoPrPolicyScaffoldConfig;
  readonly ticketSync?: RepoTicketSyncScaffoldConfig;
  readonly verify?: RepoVerifyWorkflowScaffoldConfig;
  readonly previewCleanup?: RepoPreviewCleanupScaffoldConfig;
  readonly rfcCompliance?: RepoRfcComplianceScaffoldConfig;
  readonly npmPublish?: RepoNpmPublishScaffoldConfig;
  readonly buildOnceDelivery?: RepoBuildOnceDeliveryScaffoldConfig;
}

/** PR template generation settings aligned with `changesetPolicy.requiredTemplateSections`. */
export interface RepoPrTemplateScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly sectionPrompts?: Readonly<Record<string, string>>;
  readonly checklistItems?: readonly string[];
}

/** Markdown word-budget verification settings (`build-once-gov check-doc-budget`). */
export interface DocBudgetConfig { readonly maxWords?: number; readonly includeGlobs?: readonly string[]; readonly excludeGlobs?: readonly string[]; }

/** Pre-push VCS hook scaffold settings (`.githooks/pre-push`). */
export interface RepoPrePushHookScaffoldConfig { readonly enabled?: boolean; readonly path?: string; }

/** Repository workflow and PR-template generation settings (`build-once-gov repo sync|check`). */
export interface RepoScaffoldsConfig { readonly workflows?: RepoWorkflowsScaffoldConfig; readonly prTemplate?: RepoPrTemplateScaffoldConfig; readonly prePushHook?: RepoPrePushHookScaffoldConfig; }

/** One planned generated repository scaffold file. */
export interface PlannedScaffoldFile {
  readonly kind:
    | 'merge-gate' | 'pr-fast-gates' | 'pr-policy' | 'ticket-sync' | 'verify' | 'preview-cleanup'
    | 'rfc-compliance' | 'npm-publish' | 'build-once-delivery' | 'pr-template' | 'pre-push-hook';
  readonly path: string;
  readonly content: string;
}

/** Single scaffold drift finding reported by `checkRepoScaffolds`. */
export interface ScaffoldDriftItem {
  readonly kind: PlannedScaffoldFile['kind'];
  readonly path: string;
  readonly status: 'missing' | 'drifted';
}

/** Result of checking generated repository workflows and PR templates for drift. */
export interface RepoScaffoldCheckReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly drift: readonly ScaffoldDriftItem[];
}

/** Result of syncing repository workflows and PR templates. */
export interface RepoScaffoldSyncReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly written: readonly string[];
  readonly unchanged: readonly string[];
}

/** One Markdown document exceeding the configured word budget. */
export interface DocBudgetViolation {
  readonly path: string;
  readonly words: number;
  readonly maxWords: number;
}

/** Deterministic Markdown word-budget report (`check-doc-budget`). */
export interface DocBudgetReport {
  readonly ok: boolean;
  readonly maxWords: number;
  readonly filesChecked: number;
  readonly violations: readonly DocBudgetViolation[];
}
