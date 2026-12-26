import type { ResolvedGovernanceConfig } from '../config/types.ts';

/** Resolved `aiContext` settings consumed by every context operation. */
export type AiContextSettings = ResolvedGovernanceConfig['aiContext'];

/** One on-demand module (`.ai/modules/*.md`) with its one-line front matter description. */
export interface ContextModule {
  readonly name: string;
  readonly description: string;
  readonly body: string;
}

/** One environment fact (layer L3) with the date it was last verified. */
export interface EnvironmentFact {
  readonly text: string;
  readonly verifiedAt: string | null;
}

/** Everything read from the `.ai/` source directory. */
export interface ContextSources {
  readonly core: string;
  readonly modules: readonly ContextModule[];
  readonly environment: readonly EnvironmentFact[];
  readonly ruleRegistry?: ContextRuleRegistrySource;
}

/** RFC pin resolved from the executable manifest (never hand-typed). */
export interface RfcPin {
  readonly manifestVersion: string;
  readonly rfcs: readonly string[];
}

/** Severity of a `context check` finding; only errors fail the gate. */
export type ContextFindingSeverity = 'error' | 'warning';

/** Stable machine-readable finding codes emitted by `context check`. */
export type ContextFindingCode =
  | 'source-missing'
  | 'extends-missing'
  | 'extends-duplicate'
  | 'adapter-missing'
  | 'adapter-drift'
  | 'budget-exceeded'
  | 'pin-missing'
  | 'pin-stale'
  | 'hand-typed-pin'
  | 'absolute-path'
  | 'secret-like'
  | 'stale-env-fact'
  | 'rules-registry-missing'
  | 'rules-registry-invalid'
  | 'rule-duplicate-id'
  | 'rule-duplicate-alias'
  | 'rule-invalid-field'
  | 'rule-anchor-missing'
  | 'rule-verbatim-unknown';

/** Scope of a rule-symbol registry record (`global`, repo-workspace, or pinned org manifest). */
export type ContextRuleScope = 'global' | 'workspace' | 'org';

/** Severity tier of a rule-symbol registry record. */
export type ContextRuleTier = 'MUST' | 'SHOULD';

/** One canonical rule-symbol record in the ai-context rule registry. */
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

/** Parsed rule-symbol registry document. */
export interface ContextRuleRegistry {
  readonly schemaVersion: string;
  readonly version?: string;
  readonly rules: readonly ContextRuleRecord[];
}

/** Raw rule-registry file read result attached to context sources. */
export interface ContextRuleRegistrySource {
  readonly path: string;
  readonly raw?: string;
  readonly missing?: boolean;
}

/** Outcome of parsing/validating a rule registry against loaded context sources. */
export interface ContextRuleRegistryEvaluation {
  readonly registry: ContextRuleRegistry | null;
  readonly findings: readonly ContextFinding[];
}

/** A single deterministic check result. */
export interface ContextFinding {
  readonly code: ContextFindingCode;
  readonly severity: ContextFindingSeverity;
  readonly path: string;
  readonly message: string;
}

/** A rendered adapter ready to be written or compared. */
export interface RenderedTarget {
  readonly kind: string;
  readonly path: string;
  /** Path as configured (relative for repo-scoped outputs, absolute for outside-repo profiles). */
  readonly configuredPath: string;
  /** False for absolute-path targets, which are exempt from the local-path rule. */
  readonly repoScoped: boolean;
  readonly content: string;
}
