import { detectCrossRepoDuplicates } from './crossRepoDuplicates.ts';
import type { BacklogDriftReport, DetectDriftOptions } from './types/drift.ts';
import { detectTitleBodyMismatches } from './titleBodyMismatch.ts';
import type { BacklogIssueInput } from './types/audit.ts';

export { detectCrossRepoDuplicates } from './crossRepoDuplicates.ts';
export { detectTitleBodyMismatches } from './titleBodyMismatch.ts';

/** Runs both title/body mismatch detection and cross-repo duplicate open-ticket detection. */
export const detectBacklogDrift = (
  items: readonly BacklogIssueInput[],
  options: DetectDriftOptions = {},
): BacklogDriftReport => {
  const titleBodyMismatches = detectTitleBodyMismatches(items, options.minTitleBodyOverlap);
  const crossRepoDuplicates = detectCrossRepoDuplicates(items, options.duplicateSimilarityThreshold);

  return {
    schemaVersion: '1.0',
    ok: titleBodyMismatches.length === 0 && crossRepoDuplicates.length === 0,
    itemsScanned: items.length,
    titleBodyMismatches,
    crossRepoDuplicates,
  };
};
