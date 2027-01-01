import type { SOPH_ATTRIBUTION_ERROR_CODE, SOPH_LANGUAGE } from './sophLanguageRegistries.ts';
import type { SOPH_ATTRIBUTION_KIND, SOPH_ATTRIBUTION_SCHEMA_VERSION } from './sophRegistries.ts';

/** Supported schema version literal for sophistication attribution contracts. */
export type SophAttributionSchemaVersion = typeof SOPH_ATTRIBUTION_SCHEMA_VERSION;

/** Attribution classification union (`introduced`, `own-modified`, `other-modified`). */
export type SophAttributionKind =
  (typeof SOPH_ATTRIBUTION_KIND)[keyof typeof SOPH_ATTRIBUTION_KIND];

/** Supported language union for language-aware sophistication scoring. */
export type SophLanguage = (typeof SOPH_LANGUAGE)[keyof typeof SOPH_LANGUAGE];

/** Typed error code union for sophistication attribution failures. */
export type SophAttributionErrorCode =
  (typeof SOPH_ATTRIBUTION_ERROR_CODE)[keyof typeof SOPH_ATTRIBUTION_ERROR_CODE];

/** Policy configuration controlling attribution rates and strictness. */
export interface SophAttributionConfig {
  readonly enabled: boolean;
  readonly assistedPenaltyRate: number;
  readonly editorRewardRate: number;
  readonly requireFirstAuthorForModified: boolean;
  readonly failOnNetRegression: boolean;
}

/** Single file-level change record evaluated for sophistication attribution. */
export interface SophChangeRecordInput {
  readonly filePath: string;
  readonly authorId: string;
  readonly isNewFile?: boolean;
  readonly language?: SophLanguage;
  readonly beforeContent?: string;
  readonly afterContent?: string;
  readonly sophDelta?: number;
}

/** Validated input contract for `attributeSophistication`. */
export interface SophAttributionInput {
  readonly schemaVersion?: SophAttributionSchemaVersion;
  readonly scope: string;
  readonly config?: Partial<SophAttributionConfig>;
  readonly firstAuthorMap: Readonly<Record<string, string>>;
  readonly changes: readonly SophChangeRecordInput[];
}

/** Deterministic per-file sophistication attribution breakdown. */
export interface SophFileAttribution {
  readonly filePath: string;
  readonly language: SophLanguage;
  readonly kind: SophAttributionKind;
  readonly authorId: string;
  readonly firstAuthorId: string | null;
  readonly sophDelta: number;
  readonly introducedDelta: number;
  readonly ownModifiedDelta: number;
  readonly otherModifiedDelta: number;
  readonly assistedPenalty: number;
  readonly editorReward: number;
  readonly matchedPatterns: readonly string[];
}

/** Aggregated per-author sophistication attribution summary. */
export interface SophAuthorSummary {
  readonly authorId: string;
  readonly introducedDelta: number;
  readonly ownModifiedDelta: number;
  readonly otherModifiedDelta: number;
  readonly assistedPenaltyReceived: number;
  readonly editorRewardEarned: number;
  readonly netAttributionScore: number;
  readonly filesTouched: number;
}

/** Aggregate totals across all attributed file changes. */
export interface SophAttributionTotals {
  readonly filesAnalyzed: number;
  readonly introducedCount: number;
  readonly ownModifiedCount: number;
  readonly otherModifiedCount: number;
  readonly netSophDelta: number;
  readonly totalAssistedPenalty: number;
  readonly totalEditorReward: number;
}

/** Deterministic, schema-validated report returned by `attributeSophistication`. */
export interface SophAttributionReport {
  readonly schemaVersion: SophAttributionSchemaVersion;
  readonly ok: boolean;
  readonly enabled: boolean;
  readonly scope: string;
  readonly config: SophAttributionConfig;
  readonly totals: SophAttributionTotals;
  readonly files: readonly SophFileAttribution[];
  readonly authors: readonly SophAuthorSummary[];
}
