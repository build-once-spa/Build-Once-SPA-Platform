/** Six canonical RFC-007 §2 task classes governing focused context and least-privilege tool floors. */
export const CANONICAL_TASK_CLASSES = [
  'read-only-audit',
  'docs-only',
  'code-and-unit-test',
  'ui-surface',
  'cloud-iam-or-ci',
  'release-or-incident',
] as const;

/** Canonical task class union aligned with RFC-007 §2 and §3. */
export type AgenticTaskClass = (typeof CANONICAL_TASK_CLASSES)[number];

/** Type guard verifying that an arbitrary string is one of the six canonical task classes. */
export function isAgenticTaskClass(value: string): value is AgenticTaskClass {
  return (CANONICAL_TASK_CLASSES as readonly string[]).includes(value);
}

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
