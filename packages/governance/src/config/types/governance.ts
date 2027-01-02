import type { TargetSpec, TypingStrictnessInput } from '#polyglot/types.ts';
import type { DocBudgetConfig, RepoScaffoldsConfig } from '#scaffolds/types/scaffold.ts';
import type { DeliveryConfig } from '#tracker/types/verification.ts';
import type { ChangesetPolicyConfig, PrPolicyConfig } from './changesetPolicy.ts';
import type { AiContextInstallConfig, AiContextRulesConfig } from './contextRulesAndInstall.ts';
import type {
  AiContextBundleConfig,
  AiContextCoverageConfig,
  AiContextDuplicatesConfig,
  AiContextHooksConfig,
} from './contextToolsAndVerify.ts';
import type { LintInvariantsV262Config } from '#lint/v262/types.ts';
import type { AntiGolfConfig } from '#lint/readability/types.ts';
import type { LintZeroDepSharedContractsConfig } from '#lint/zeroDepContracts/types.ts';
import type { LintAtomicHydrationConfig } from '#lint/atomicHydration/types.ts';
import type { LintProdBundlePurityConfig } from '#lint/prodBundlePurity/types.ts';
import type { LintUxFloorConfig } from '#lint/uxFloor/types.ts';
import type { LintTotalCoupledRegistriesConfig } from '#lint/totalCoupledRegistries/types.ts';
import type { LintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
import type { LintPortKernelConfig } from '#lint/portKernel/types.ts';
import type { LintOrphanDeferredConfig } from '#lint/orphanDeferred/types.ts';
import type { LintInlineUiCopyConfig } from '#lint/uiCopy/types.ts';
import type { LintConfigDefaultsConfig } from '#lint/configDefaults/types.ts';
import type { LintRegexDisciplineConfig } from '#lint/regexDiscipline/types.ts';
import type {
  LintEmptyDirsConfig,
  LintFunctionsConfig,
  LintPlacementConfig,
  LintSiblingPathsConfig,
  LintStrictHygieneConfig,
} from './lintPolicy.ts';
import type { LintStructureConfig } from './structurePolicy.ts';
import type { RepoHygieneConfig, TicketSyncConfig } from './ticketSync.ts';

/** Named built-in governance preset identifiers composable via `presets`. */
export type GovernancePresetName = 'rfc-001' | 'zero-framework' | 'spa-app' | 'backend-service' | 'docs-only' | 'brownfield' | 'org-recommended' | 'author-strict';

/** Readability thresholds enforced by the RFC-001 §7.5 semantic readability pass. */
export interface ReadabilityConfig {
  readonly maxBlockStatements?: number;
  readonly minStatementsForSpanCheck?: number;
  readonly maxBlockLines?: number;
  readonly requireExportedJsDoc?: boolean;
  readonly antiGolf?: AntiGolfConfig;
}

/** Architectural boundary folder names checked by the RFC-001 AST linter. */
export interface LintBoundaryDirsConfig { readonly platform?: readonly string[]; readonly selectors?: readonly string[]; readonly controllers?: readonly string[]; }

/** Parameterized AST lint configuration replacing repo-specific hardcoded constants. */
export interface LintConfig {
  readonly skipDirs?: readonly string[];
  readonly allowedCastFiles?: readonly string[];
  readonly forbiddenImports?: readonly string[];
  readonly boundaryDirs?: LintBoundaryDirsConfig;
  readonly readability?: ReadabilityConfig;
  readonly emptyDirs?: LintEmptyDirsConfig;
  readonly siblingPaths?: LintSiblingPathsConfig;
  readonly strictHygiene?: LintStrictHygieneConfig;
  readonly functions?: LintFunctionsConfig;
  readonly placement?: LintPlacementConfig;
  readonly structure?: LintStructureConfig;
  readonly invariants?: LintInvariantsV262Config;
  readonly zeroDepSharedContracts?: LintZeroDepSharedContractsConfig;
  readonly atomicHydrationAndRouteCommit?: LintAtomicHydrationConfig;
  readonly totalCoupledRegistries?: LintTotalCoupledRegistriesConfig;
  readonly closedWorldEnums?: LintClosedWorldEnumsConfig;
  readonly prodBundlePurity?: LintProdBundlePurityConfig;
  readonly uxFloor?: LintUxFloorConfig; readonly portKernel?: LintPortKernelConfig;
  readonly orphanDeferred?: LintOrphanDeferredConfig;
  readonly inlineUiCopy?: LintInlineUiCopyConfig; readonly configDefaults?: LintConfigDefaultsConfig;
  readonly regexDiscipline?: LintRegexDisciplineConfig;
}

/** Parameterized coverage floor and glob policy for Node's native coverage runner or polyglot reports. */
export interface CoverageConfig {
  readonly minLines?: number; readonly minBranches?: number; readonly minFuncs?: number;
  readonly includes?: readonly string[]; readonly excludes?: readonly string[];
  readonly tests?: readonly string[]; readonly isolatedTests?: readonly string[];
  readonly polyglot?: readonly string[];
}

/** Parameterized executable RFC source and scoring configuration. */
export interface RfcScoreConfig {
  readonly rfcRepo?: string; readonly rfcRef?: string; readonly rawBaseUrl?: string; readonly manifestPath?: string;
  readonly baseRef?: string; readonly allFiles?: boolean; readonly failUnder?: number; readonly warnUnder?: number;
  readonly failOnMust?: boolean; readonly floatingRefs?: readonly string[]; readonly fetchTimeoutMs?: number;
  readonly aiEndpoint?: string; readonly aiModel?: string;
  readonly sarifIn?: readonly string[]; readonly coverageIn?: readonly string[]; readonly lintersIn?: readonly string[];
}

/** Vendor adapter kinds that `context sync` can generate from the single `.ai/` source. */
export type AiContextTargetKind =
  | 'agents-md' | 'gemini-md' | 'claude-md' | 'copilot-instructions'
  | 'cursor-rules' | 'portable-profile' | 'custom';

/** One generated adapter output; absolute paths are allowed for outside-the-repo profiles. */
export interface AiContextTarget { readonly kind: AiContextTargetKind; readonly path: string }

/** RFC pin source for generated adapters (reuses rfcScore repo and ref resolution). */
export interface AiContextRfcConfig { readonly manifestPath?: string; readonly ref?: string; readonly liveManifestSync?: boolean }

/** Handoff ledger settings (volatile layer L4, never part of the always-loaded core). */
export interface AiContextHandoffConfig {
  readonly path?: string;
  readonly repos?: readonly string[];
  readonly staleEnvDays?: number;
}

/** Portable AI context pack configuration (RFC-006): one source, generated vendor adapters. */
export interface AiContextConfig {
  /** Ordered base context pack directories (relative to repo root or absolute) layered beneath local sources. */
  readonly extends?: readonly string[];
  /** When true, omit inherited parent `core.md` prose in child overlays and emit a 1-line `extends` pin. */
  readonly dedupeInheritedCore?: boolean;
  readonly sourceDir?: string;
  readonly coreFile?: string;
  readonly modulesDir?: string;
  readonly environmentFile?: string;
  readonly targets?: readonly AiContextTarget[];
  readonly budgets?: { readonly alwaysLoadedBytes?: number };
  readonly rfc?: AiContextRfcConfig;
  readonly handoff?: AiContextHandoffConfig;
  readonly rules?: AiContextRulesConfig;
  readonly bundle?: AiContextBundleConfig;
  readonly duplicates?: AiContextDuplicatesConfig;
  readonly coverage?: AiContextCoverageConfig;
  readonly hooks?: AiContextHooksConfig;
  readonly install?: AiContextInstallConfig;
}

/** How verbose the visible work-log baseline template should be. */
export type WorkLogVerbosity = 'concise' | 'detailed';

/** Thin configurable overrides for the visible work-log baseline. */
export interface WorkLogConfig {
  readonly verbosity?: WorkLogVerbosity;
  readonly delimiter?: string;
  readonly requireScriptLinks?: boolean;
}

/** Disjoint work-log setting: false=disabled, true=default baseline, object=enabled overrides. */
export type WorkLogSetting = false | true | WorkLogConfig;

/** User-authored governance configuration loaded from `.ts`, `.json`, or `package.json`. */
export interface GovernanceConfig {
  readonly extends?: string;
  readonly presets?: readonly GovernancePresetName[];
  readonly target?: TargetSpec;
  readonly typingStrictness?: TypingStrictnessInput;
  readonly lint?: LintConfig;
  readonly coverage?: CoverageConfig;
  readonly rfcScore?: RfcScoreConfig;
  readonly changesetPolicy?: ChangesetPolicyConfig;
  /** @deprecated Use `changesetPolicy` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
  readonly prPolicy?: PrPolicyConfig;
  readonly ticketSync?: TicketSyncConfig;
  readonly repoHygiene?: RepoHygieneConfig;
  readonly delivery?: DeliveryConfig;
  readonly aiContext?: AiContextConfig;
  readonly workLog?: WorkLogSetting;
  readonly repoScaffolds?: RepoScaffoldsConfig;
  readonly docBudget?: DocBudgetConfig;
}
