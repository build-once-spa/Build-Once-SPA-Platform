/** Canonical task class union aligned with RFC-007 §2 and §3. */
export type AgenticTaskClass =
  | 'read-only-audit'
  | 'docs-only'
  | 'code-and-unit-test'
  | 'ui-surface'
  | 'cloud-iam-or-ci'
  | 'release-or-incident';

/** Declarative focused-context profile binding a task class to its minimal L2 modules and budget. */
export interface ContextProfileSpec {
  readonly taskClass: AgenticTaskClass;
  readonly description: string;
  readonly moduleGlobs: readonly string[];
  readonly includeEnvironment: boolean;
  readonly maxActiveBytes: number;
}

/** Optional per-task-class overrides customizing module globs, environment loading, or byte ceilings. */
export type ContextProfileOverrides = Readonly<
  Partial<Record<AgenticTaskClass, Partial<Omit<ContextProfileSpec, 'taskClass'>>>>
>;

/** Measured byte and estimated-token footprint for one focused context profile. */
export interface EvaluatedContextProfile {
  readonly taskClass: AgenticTaskClass;
  readonly l0Bytes: number;
  readonly selectedModules: readonly string[];
  readonly omittedModules: readonly string[];
  readonly selectedModuleBytes: number;
  readonly omittedModuleBytes: number;
  readonly environmentBytes: number;
  readonly totalActiveBytes: number;
  readonly estActiveTokens: number;
  readonly savedBytesVsAll: number;
  readonly savedTokensVsAll: number;
  readonly maxActiveBytes: number;
  readonly withinBudget: boolean;
}
