import type { AgentRoleTier } from '../router/types.ts';

/** Canonical cost-routing tier identifier (`C0` local free through `C3` metered burst). */
export type TemplateCostTier = 'C0' | 'C1' | 'C2' | 'C3';

/** Canonical data-classification label used by template cost-routing tables. */
export type TemplateDataClass = 'public-oss' | 'private-repo' | 'restricted-local';

/** Consumer-injectable role-tier definition or override for the model-guide template. */
export interface ModelRoleTierOverlay {
  readonly tier: AgentRoleTier;
  readonly title?: string;
  readonly primaryCapabilities: readonly string[];
  readonly defaultModels?: readonly string[];
  readonly guardrails?: readonly string[];
}

/** Consumer-injectable `C0`–`C3` cost-routing rule for the model-guide template. */
export interface ModelCostRoutingRule {
  readonly costClass: TemplateCostTier;
  readonly label: string;
  readonly allowedDataClasses: readonly TemplateDataClass[];
  readonly preferredFor: string;
  readonly escalationRule: string;
}

/** Custom Markdown section overlay injected into a rendered template. */
export interface TemplateSectionOverlay {
  readonly heading: string;
  readonly body: string;
  readonly order?: number;
}

/** Configuration for rendering a vendor-neutral model-guide template (`#300`). */
export interface ModelGuideTemplateConfig {
  readonly title?: string;
  readonly description?: string;
  readonly roleTiers?: readonly ModelRoleTierOverlay[];
  readonly costRoutingRules?: readonly ModelCostRoutingRule[];
  readonly extraSections?: readonly TemplateSectionOverlay[];
  readonly variables?: Readonly<Record<string, string>>;
  readonly maxBytes?: number;
  readonly sanitizeWorkstationPaths?: boolean;
}

/** Structured recurring-task runbook entry with injectable command/verification steps. */
export interface TaskRunbookEntry {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly roleTier?: AgentRoleTier;
  readonly commands: readonly string[];
  readonly verification?: readonly string[];
  readonly notes?: readonly string[];
}

/** Configuration for rendering a recurring-task runbook template with overlays (`#300`). */
export interface TaskRunbookTemplateConfig {
  readonly title?: string;
  readonly description?: string;
  readonly defaultTasks?: readonly TaskRunbookEntry[];
  readonly tasks?: readonly TaskRunbookEntry[];
  readonly commandOverrides?: Readonly<Record<string, readonly string[]>>;
  readonly extraSections?: readonly TemplateSectionOverlay[];
  readonly variables?: Readonly<Record<string, string>>;
  readonly maxBytes?: number;
  readonly sanitizeWorkstationPaths?: boolean;
}

/** Machine-readable validation finding code emitted by template checks. */
export type TemplateValidationCode =
  | 'unresolved-placeholder'
  | 'unsafe-secret'
  | 'workstation-path'
  | 'budget-exceeded'
  | 'non-deterministic'
  | 'invalid-template-input';

/** Structured validation finding emitted while rendering or validating a template. */
export interface TemplateValidationFinding {
  readonly code: TemplateValidationCode;
  readonly severity: 'error' | 'warning';
  readonly message: string;
  readonly field?: string;
}

/** Deterministic rendered template artifact with byte metrics and validation findings. */
export interface RenderedTemplateResult {
  readonly kind: 'model-guide' | 'task-runbook';
  readonly markdown: string;
  readonly bytes: number;
  readonly maxBytes: number;
  readonly placeholdersResolved: readonly string[];
  readonly sanitizedPathCount: number;
  readonly findings: readonly TemplateValidationFinding[];
  readonly ok: boolean;
}

/** Determinism and drift comparison outcome for a rendered template. */
export interface TemplateDriftResult {
  readonly ok: boolean;
  readonly drifted: boolean;
  readonly deterministic: boolean;
  readonly findings: readonly TemplateValidationFinding[];
}
