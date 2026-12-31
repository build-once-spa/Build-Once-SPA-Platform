import type { ContextHarnessInstallTarget } from '#context/install/types.ts';

/** Scope of a rule-symbol registry record (`global`, repo-workspace, or pinned org manifest). */
export type ContextRuleScope = 'global' | 'workspace' | 'org';

/** Severity tier of a rule-symbol registry record. */
export type ContextRuleTier = 'MUST' | 'SHOULD';

/** One canonical rule-symbol record in an AI context rule registry. */
export interface ContextRuleRecord {
  readonly id: string;
  readonly scope: ContextRuleScope;
  readonly tier: ContextRuleTier;
  readonly title: string;
  readonly cues: readonly string[];
  readonly module: string;
  readonly anchor: string;
  readonly aliases?: readonly string[];
  readonly examplesRef?: string;
}

/** Consumer-injectable patch operation over extended base rule registries (`#297`). */
export type ContextRulePatch =
  | { readonly op: 'add'; readonly rule: ContextRuleRecord }
  | { readonly op: 'override'; readonly id: string; readonly changes: Partial<Omit<ContextRuleRecord, 'id'>> }
  | { readonly op: 'disable'; readonly id: string; readonly reason?: string };

/** L0 rule digest rendering format: flat bullet list or 2-tier cue-grouped index. */
export type AiContextRuleDigestFormat = 'list' | 'cue-index';

/** Optional rule-symbol registry + L0 digest settings for agent rules. */
export interface AiContextRuleDigestConfig {
  readonly enabled?: boolean;
  readonly verbatimIds?: readonly string[];
  readonly format?: AiContextRuleDigestFormat;
  readonly mustOnlyIds?: boolean;
}

/** Composable rule registry configuration supporting `extends` base packs and injectable `patches`. */
export interface AiContextRulesConfig {
  readonly extends?: readonly string[];
  readonly registryPath?: string;
  readonly patches?: readonly ContextRulePatch[];
  readonly scope?: 'global' | 'workspace';
  readonly digest?: AiContextRuleDigestConfig;
}

/** Normalized `aiContext.rules` settings consumed across sync, check, and resolve flows. */
export interface ResolvedAiContextRulesConfig {
  readonly extends?: readonly string[];
  readonly registryPath?: string;
  readonly patches?: readonly ContextRulePatch[];
  readonly scope: 'global' | 'workspace';
  readonly digest: {
    readonly enabled: boolean;
    readonly verbatimIds: readonly string[];
    readonly format?: AiContextRuleDigestFormat;
    readonly mustOnlyIds?: boolean;
  };
}

/** Declarative copy mapping from canonical repo output to an installed harness or custom path. */
export interface AiContextInstallFileInput {
  readonly from: string;
  readonly to?: string;
  readonly harness?: ContextHarnessInstallTarget['harness'];
  readonly registryTarget?: boolean;
  readonly optionalDir?: string;
}

/** Declarative recursive directory sync mapping. */
export interface AiContextInstallDirectoryInput {
  readonly from: string;
  readonly to: string;
}

/** Declarative workspace pointer file verified or written during installation. */
export interface AiContextInstallPointerInput {
  readonly path: string;
  readonly content: string;
}

/** Declarative local workstation/workspace context installation settings (`#298`). */
export interface AiContextInstallConfig {
  readonly homeDir?: string;
  readonly workspaceDir?: string;
  readonly requiredSources?: readonly string[];
  readonly files?: readonly AiContextInstallFileInput[];
  readonly directories?: readonly AiContextInstallDirectoryInput[];
  readonly pointers?: readonly AiContextInstallPointerInput[];
  readonly cleanupPaths?: readonly string[];
}

/** Normalized `aiContext.install` settings consumed by `build-once-agentic context install`. */
export interface ResolvedAiContextInstallConfig {
  readonly homeDir?: string;
  readonly workspaceDir?: string;
  readonly requiredSources: readonly string[];
  readonly files: readonly AiContextInstallFileInput[];
  readonly directories: readonly AiContextInstallDirectoryInput[];
  readonly pointers: readonly AiContextInstallPointerInput[];
  readonly cleanupPaths: readonly string[];
}
