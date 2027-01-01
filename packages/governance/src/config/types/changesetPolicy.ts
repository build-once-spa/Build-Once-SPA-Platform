/** Conventional PR title validation parameters for squash-and-merge repositories. */
export interface ConventionalTitleConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
  readonly types?: readonly string[];
  readonly requireScope?: boolean;
}

/** Non-blocking or hard-ceiling PR diff size budget settings. */
export interface DiffSizeBudgetConfig {
  readonly mode?: 'warn' | 'error';
  readonly warnLines?: number;
  readonly maxLines?: number;
  readonly exemptLabels?: readonly string[];
  readonly excludeGlobs?: readonly string[];
}

/** Named UI surface or deployed endpoint tracked for per-surface Before & After visual evidence (`RFC-005 §2.6`, `PM-003`). */
export interface VisualEvidenceSurfaceConfig {
  readonly id: string;
  readonly label?: string;
  readonly endpoint?: string;
  readonly globs: readonly string[];
  readonly packages?: readonly string[];
  readonly route?: string;
  readonly regressionSuites?: readonly string[];
}

/** Diff-scoped RFC-005 §2.6 Before & After Visual Evidence policy for effectively-UI-changing pull requests. */
export interface VisualEvidencePolicyConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
  readonly uiGlobs?: readonly string[];
  readonly excludeGlobs?: readonly string[];
  readonly exemptLabels?: readonly string[];
  readonly surfaces?: readonly VisualEvidenceSurfaceConfig[];
  readonly sharedUiGlobs?: readonly string[];
  /** Dependency manifest/lockfile globs inspected for UI/player package bumps (`PM-010`). */
  readonly dependencyManifestGlobs?: readonly string[];
  /** Package-name globs whose version changes are effectively UI-changing (`PM-010`). */
  readonly uiDependencyPatterns?: readonly string[];
  /** Optional shared workflow globs that alter rendered consumer surfaces (`PM-010`). */
  readonly uiWorkflowGlobs?: readonly string[];
  /** When true, direct surface rendering diffs require `0.00%` pixel-diff proof or an exempt label instead of plain `No visual change:`. */
  readonly requireVerifiedNoVisualChange?: boolean;
}

/** Diff-scoped RFC-001 §10.4 deployed sandbox/preview Testing Instructions policy for client-side changesets. */
export interface PreviewTestingPolicyConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
  readonly clientGlobs?: readonly string[];
  readonly excludeGlobs?: readonly string[];
  readonly exemptLabels?: readonly string[];
  readonly requirePreviewUrl?: boolean;
  readonly requireHappyPath?: boolean;
  readonly requireSadPath?: boolean;
}

/** Diff-scoped context domain identifiers for the Operational Readiness Checklist. */
export type OperationalChecklistDomain =
  | 'ui-surface'
  | 'edge-or-routing'
  | 'smart-tv-or-player'
  | 'cloud-iam-or-backend'
  | 'published-package-or-config';

/** Universal floor plus context-driven Operational Readiness Checklist policy. */
export interface OperationalChecklistPolicyConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
}

/** Pre-publish hygiene rules guarding against secrets, local paths, and OS junk files. */
export interface PublishSafetyConfig {
  readonly enabled?: boolean;
  readonly forbiddenFiles?: readonly string[];
  readonly forbiddenContentPatterns?: readonly string[];
}

/** Ticket linkage and zero-friction escape-hatch policy enforced on PRs. */
export interface TicketLinkPolicyConfig {
  readonly required?: boolean;
  readonly mode?: 'warn' | 'error';
  readonly closingKeywords?: readonly string[];
  readonly exemptLabels?: readonly string[];
  readonly exemptActors?: readonly string[];
  readonly exemptBranches?: readonly string[];
  readonly allowCrossRepo?: boolean;
}

/** Context-triggered PR-body section required only when matching changed files or labels apply. */
export interface ConditionalPrBodySectionConfig {
  readonly section: string;
  readonly changedFileGlobs?: readonly string[];
  readonly labelsAny?: readonly string[];
  readonly mode?: 'warn' | 'error';
  readonly guidance?: string;
}

/** Branch staleness and merge-conflict risk gate settings (`STALE_BASE_BRANCH`). */
export interface StaleBaseBranchPolicyConfig {
  readonly enabled?: boolean;
  readonly mode?: 'warn' | 'error';
  readonly maxCommitsBehind?: number;
  readonly maxMergeBaseAgeHours?: number;
  readonly failOnConflict?: boolean;
}

/** Unified changeset template, body, title, ticket-link, size, visual evidence, preview testing, checklist, and safety policy. */
export interface ChangesetPolicyConfig {
  readonly templatePaths?: readonly string[];
  readonly requiredTemplateSections?: readonly string[];
  readonly requiredPrBodySections?: readonly string[];
  readonly requiredBodySectionsMode?: 'warn' | 'error';
  readonly bodySectionsMode?: 'warn' | 'error';
  readonly conditionalPrBodySections?: readonly ConditionalPrBodySectionConfig[];
  readonly previewCommentMarker?: string;
  readonly previewRetentionDays?: number;
  readonly conventionalTitle?: boolean | ConventionalTitleConfig;
  readonly diffSizeBudget?: DiffSizeBudgetConfig;
  readonly visualEvidence?: VisualEvidencePolicyConfig;
  readonly previewTesting?: PreviewTestingPolicyConfig;
  readonly operationalChecklist?: OperationalChecklistPolicyConfig;
  readonly publishSafety?: PublishSafetyConfig;
  readonly ticketPolicy?: TicketLinkPolicyConfig;
  readonly staleBaseBranch?: StaleBaseBranchPolicyConfig;
}

/** @deprecated Use `ChangesetPolicyConfig` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrPolicyConfig = ChangesetPolicyConfig;
