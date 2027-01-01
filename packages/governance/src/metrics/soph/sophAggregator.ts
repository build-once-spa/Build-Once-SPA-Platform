import { classifySophChange, resolveDeltaAndPatterns, round4 } from './sophClassifier.ts';
import { detectSophLanguage } from './sophLanguagePatterns.ts';
import { SOPH_ATTRIBUTION_KIND, SOPH_ATTRIBUTION_SCHEMA_VERSION } from './sophRegistries.ts';
import type {
  SophAttributionConfig,
  SophAttributionReport,
  SophAuthorSummary,
  SophChangeRecordInput,
  SophFileAttribution,
} from './types.ts';

/** Mutable per-author accumulator used during a single attribution pass. */
export interface MutableAuthorBucket {
  introducedDelta: number;
  ownModifiedDelta: number;
  otherModifiedDelta: number;
  assistedPenaltyReceived: number;
  editorRewardEarned: number;
  filesTouched: number;
}

const getOrInitBucket = (map: Map<string, MutableAuthorBucket>, authorId: string): MutableAuthorBucket => {
  const existing = map.get(authorId);
  if (existing !== undefined) return existing;

  const created: MutableAuthorBucket = {
    introducedDelta: 0,
    ownModifiedDelta: 0,
    otherModifiedDelta: 0,
    assistedPenaltyReceived: 0,
    editorRewardEarned: 0,
    filesTouched: 0,
  };

  map.set(authorId, created);
  return created;
};

/** Evaluates and records a single change into author buckets, returning its `SophFileAttribution`. */
export const evaluateSophChange = (
  change: SophChangeRecordInput,
  firstAuthorMap: Readonly<Record<string, string>>,
  config: SophAttributionConfig,
  authorBuckets: Map<string, MutableAuthorBucket>,
): SophFileAttribution => {
  const language = detectSophLanguage(change.filePath, change.language);
  const { kind, firstAuthorId } = classifySophChange(change, firstAuthorMap, config);
  const { sophDelta, matchedPatterns } = resolveDeltaAndPatterns(change);

  const introducedDelta = kind === SOPH_ATTRIBUTION_KIND.INTRODUCED ? sophDelta : 0;
  const ownModifiedDelta = kind === SOPH_ATTRIBUTION_KIND.OWN_MODIFIED ? sophDelta : 0;
  const otherModifiedDelta = kind === SOPH_ATTRIBUTION_KIND.OTHER_MODIFIED ? sophDelta : 0;

  const positiveOtherGain = kind === SOPH_ATTRIBUTION_KIND.OTHER_MODIFIED && sophDelta > 0 ? sophDelta : 0;
  const assistedPenalty = round4(positiveOtherGain * config.assistedPenaltyRate);
  const editorReward = round4(positiveOtherGain * config.editorRewardRate);

  const editorBucket = getOrInitBucket(authorBuckets, change.authorId);
  editorBucket.introducedDelta = round4(editorBucket.introducedDelta + introducedDelta);
  editorBucket.ownModifiedDelta = round4(editorBucket.ownModifiedDelta + ownModifiedDelta);
  editorBucket.otherModifiedDelta = round4(editorBucket.otherModifiedDelta + otherModifiedDelta);
  editorBucket.editorRewardEarned = round4(editorBucket.editorRewardEarned + editorReward);
  editorBucket.filesTouched += 1;

  if (assistedPenalty > 0 && firstAuthorId !== null) {
    const firstBucket = getOrInitBucket(authorBuckets, firstAuthorId);
    firstBucket.assistedPenaltyReceived = round4(firstBucket.assistedPenaltyReceived + assistedPenalty);
  }

  return {
    filePath: change.filePath,
    language,
    kind,
    authorId: change.authorId,
    firstAuthorId,
    sophDelta,
    introducedDelta,
    ownModifiedDelta,
    otherModifiedDelta,
    assistedPenalty,
    editorReward,
    matchedPatterns,
  };
};

/** Sorts file attributions and aggregates deterministic per-author summaries. */
export const finalizeSophReport = (
  scope: string,
  config: SophAttributionConfig,
  fileResults: readonly SophFileAttribution[],
  authorBuckets: ReadonlyMap<string, MutableAuthorBucket>,
): SophAttributionReport => {
  const files = [...fileResults].sort(
    (a, b) => a.filePath.localeCompare(b.filePath) || a.authorId.localeCompare(b.authorId),
  );

  const authors: SophAuthorSummary[] = [...authorBuckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([authorId, b]) => ({
      authorId,
      introducedDelta: b.introducedDelta,
      ownModifiedDelta: b.ownModifiedDelta,
      otherModifiedDelta: b.otherModifiedDelta,
      assistedPenaltyReceived: b.assistedPenaltyReceived,
      editorRewardEarned: b.editorRewardEarned,
      netAttributionScore: round4(
        b.introducedDelta + b.ownModifiedDelta + b.otherModifiedDelta + b.editorRewardEarned - b.assistedPenaltyReceived,
      ),
      filesTouched: b.filesTouched,
    }));

  const netSophDelta = round4(files.reduce((sum, f) => sum + f.sophDelta, 0));

  return {
    schemaVersion: SOPH_ATTRIBUTION_SCHEMA_VERSION,
    ok: !config.failOnNetRegression || netSophDelta >= 0,
    enabled: true,
    scope,
    config,
    totals: {
      filesAnalyzed: files.length,
      introducedCount: files.filter((f) => f.kind === SOPH_ATTRIBUTION_KIND.INTRODUCED).length,
      ownModifiedCount: files.filter((f) => f.kind === SOPH_ATTRIBUTION_KIND.OWN_MODIFIED).length,
      otherModifiedCount: files.filter((f) => f.kind === SOPH_ATTRIBUTION_KIND.OTHER_MODIFIED).length,
      netSophDelta,
      totalAssistedPenalty: round4(files.reduce((sum, f) => sum + f.assistedPenalty, 0)),
      totalEditorReward: round4(files.reduce((sum, f) => sum + f.editorReward, 0)),
    },
    files,
    authors,
  };
};
