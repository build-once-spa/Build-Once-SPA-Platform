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
}

/** Consumer-injectable patch operation over extended base rule registries (`#297`). */
export type ContextRulePatch =
  | { readonly op: 'add'; readonly rule: ContextRuleRecord }
  | { readonly op: 'override'; readonly id: string; readonly changes: Partial<Omit<ContextRuleRecord, 'id'>> }
  | { readonly op: 'disable'; readonly id: string; readonly reason?: string };

/** Optional rule-symbol registry + L0 digest settings for agent rules. */
export interface AiContextRuleDigestConfig {
  readonly enabled?: boolean;
  readonly verbatimIds?: readonly string[];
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
  };
}
