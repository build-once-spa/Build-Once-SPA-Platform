/** Lifecycle state for an active manifest rule. */
export type RfcRuleLifecycle = 'active' | 'deprecated';

/** Owner/reason/expiry metadata attached to an active deprecated rule. */
export interface RfcRuleDeprecation {
  readonly since: string;
  readonly reason: string;
  readonly owner: string;
  readonly supersededBy?: string;
  readonly reviewBy?: string;
  readonly expiresAt?: string;
}

/** Compatibility mapping from a retired rule ID to one canonical active rule. */
export interface RfcRuleAlias {
  readonly id: string;
  readonly canonicalId: string;
  readonly since: string;
  readonly retiredIn: string;
  readonly reason: string;
  readonly owner: string;
  readonly reviewBy?: string;
  readonly expiresAt?: string;
}

/** Deterministic lifecycle validation result for an RFC manifest. */
export interface RfcRuleLifecycleValidation {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly activeRuleIds: readonly string[];
  readonly deprecatedRuleIds: readonly string[];
  readonly aliasCount: number;
}

/** Resolution result when a caller looks up an active or retired rule ID. */
export interface RfcRuleResolution {
  readonly requestedId: string;
  readonly canonicalId: string;
  readonly deprecated: boolean;
  readonly warning?: string | undefined;
  readonly deprecatedMetadata?: RfcRuleDeprecation | undefined;
  readonly alias?: RfcRuleAlias;
}

/** One deterministic compatibility table row for a retired rule ID. */
export interface RfcRuleMigrationEntry {
  readonly id: string;
  readonly canonicalId: string;
  readonly since: string;
  readonly retiredIn: string;
  readonly reason: string;
  readonly owner: string;
  readonly reviewBy?: string;
  readonly expiresAt?: string;
}

/** Field-level changes for one rule ID between two manifest revisions. */
export interface RfcRuleFieldChange {
  readonly field: string;
  readonly from: unknown;
  readonly to: unknown;
}

/** Deterministic diff between two RFC manifest revisions. */
export interface RfcManifestDiff {
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly addedRuleIds: readonly string[];
  readonly removedRuleIds: readonly string[];
  readonly changedRules: readonly { readonly id: string; readonly changes: readonly RfcRuleFieldChange[] }[];
  readonly addedAliases: readonly RfcRuleAlias[];
  readonly removedAliases: readonly RfcRuleAlias[];
}

/** One stale retired-ID reference found in an active repository file. */
export interface RfcRuleReferenceFinding {
  readonly file: string;
  readonly line: number;
  readonly retiredId: string;
  readonly canonicalId: string;
  readonly snippet: string;
}

/** Result of auditing active files for retired rule IDs. */
export interface RfcRuleReferenceAudit {
  readonly ok: boolean;
  readonly scannedFiles: number;
  readonly retiredRuleIds: readonly string[];
  readonly findings: readonly RfcRuleReferenceFinding[];
}
