/** Conventional PR title validation parameters for squash-and-merge repositories. */
export interface ConventionalTitleConfig {
  readonly enabled?: boolean;
  readonly types?: readonly string[];
  readonly requireScope?: boolean;
}

/** Non-blocking or hard-ceiling PR diff size budget settings. */
export interface DiffSizeBudgetConfig {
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
}

/** Diff-scoped RFC-005 §2.6 Before & After Visual Evidence policy for effectively-UI-changing pull requests. */
export interface VisualEvidencePolicyConfig {
  readonly enabled?: boolean;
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

/** Unified changeset template, body, title, ticket-link, size, visual evidence, preview testing, checklist, and safety policy. */
export interface ChangesetPolicyConfig {
  readonly templatePaths?: readonly string[];
  readonly requiredTemplateSections?: readonly string[];
  readonly requiredPrBodySections?: readonly string[];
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
}

/** @deprecated Use `ChangesetPolicyConfig` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrPolicyConfig = ChangesetPolicyConfig;

/** Default client-side path globs triggering deployed sandbox preview testing instructions. */
export const DEFAULT_PREVIEW_CLIENT_GLOBS: readonly string[] = Object.freeze([
  'src/**',
  'public/**',
  '**/*.css',
  '**/*.html',
  'packages/ui-*/**',
  'packages/platform/**',
  'packages/runtime-base-path/**',
  'packages/vite-adapter/**',
  'packages/react-adapter/**',
  'packages/vue-adapter/**',
  'workbench/**',
  'examples/*/src/**',
  'examples/*/public/**',
  'examples/*/index.html',
  'examples/shared/**',
  'apps/*/src/**',
  'apps/*/public/**',
  'apps/*/index.html',
]);

/** Default non-client, test, docs, and package-metadata exclusions for preview testing checks. */
export const DEFAULT_PREVIEW_EXCLUDE_GLOBS: readonly string[] = Object.freeze([
  '**/*.test.ts',
  '**/*.spec.ts',
  '**/__tests__/**',
  '**/__fixtures__/**',
  'tests/**',
  '**/*.md',
  '**/package.json',
  '**/package-lock.json',
  'packages/governance/**',
  'packages/agentic/**',
  'packages/npm-publisher/**',
  'packages/cdk-*/**',
  'packages/deploy-cli/**',
]);
