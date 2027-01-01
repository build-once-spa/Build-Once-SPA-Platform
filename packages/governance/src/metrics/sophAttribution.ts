import {
  evaluateSophChange,
  finalizeSophReport,
  type MutableAuthorBucket,
} from './soph/sophAggregator.ts';
import { SophAttributionValidationError, resolveSophAttributionConfig } from './soph/sophConfig.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE } from './soph/sophLanguageRegistries.ts';
import { SOPH_ATTRIBUTION_SCHEMA_VERSION } from './soph/sophRegistries.ts';
import type {
  SophAttributionConfig,
  SophAttributionInput,
  SophAttributionReport,
  SophFileAttribution,
} from './soph/types.ts';

const buildDisabledReport = (scope: string, config: SophAttributionConfig): SophAttributionReport => ({
  schemaVersion: SOPH_ATTRIBUTION_SCHEMA_VERSION,
  ok: true,
  enabled: false,
  scope,
  config,
  totals: {
    filesAnalyzed: 0,
    introducedCount: 0,
    ownModifiedCount: 0,
    otherModifiedCount: 0,
    netSophDelta: 0,
    totalAssistedPenalty: 0,
    totalEditorReward: 0,
  },
  files: [],
  authors: [],
});

/** Evaluates introduced-vs-modified sophistication attribution with assisted penalties and editor rewards. */
export const attributeSophistication = (input: SophAttributionInput): SophAttributionReport => {
  if (typeof input.scope !== 'string' || input.scope.trim().length === 0) {
    throw new SophAttributionValidationError('Input scope must be a non-empty string.');
  }

  if (input.schemaVersion !== undefined && input.schemaVersion !== SOPH_ATTRIBUTION_SCHEMA_VERSION) {
    throw new SophAttributionValidationError(
      `Unsupported schemaVersion "${String(input.schemaVersion)}"; expected "${SOPH_ATTRIBUTION_SCHEMA_VERSION}".`,
      SOPH_ATTRIBUTION_ERROR_CODE.UNSUPPORTED_SCHEMA,
    );
  }

  const config = resolveSophAttributionConfig(input.config);
  if (!config.enabled) return buildDisabledReport(input.scope.trim(), config);

  const authorBuckets = new Map<string, MutableAuthorBucket>();
  const fileResults: SophFileAttribution[] = [];

  for (const change of input.changes) {
    fileResults.push(evaluateSophChange(change, input.firstAuthorMap, config, authorBuckets));
  }

  return finalizeSophReport(input.scope.trim(), config, fileResults, authorBuckets);
};
