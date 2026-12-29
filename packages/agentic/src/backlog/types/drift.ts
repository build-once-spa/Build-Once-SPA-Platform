/** Finding emitted when an issue title domain mismatches its body summary/roadmap text. */
export interface TitleBodyMismatchFinding {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly titleDomains: readonly string[];
  readonly matchedDomains: readonly string[];
  readonly overlapRatio: number;
  readonly detail: string;
}

/** Reference to an open issue participating in a cross-repo duplicate cluster. */
export interface DuplicateIssueRef {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly url?: string;
}

/** Cluster of open issues across different repositories sharing the same normalized topic. */
export interface CrossRepoDuplicateGroup {
  readonly topicKey: string;
  readonly similarity: number;
  readonly items: readonly DuplicateIssueRef[];
  readonly detail: string;
}

/** Options controlling `detectBacklogDrift`. */
export interface DetectDriftOptions {
  readonly minTitleBodyOverlap?: number;
  readonly duplicateSimilarityThreshold?: number;
}

/** Deterministic JSON report returned by `detectBacklogDrift`. */
export interface BacklogDriftReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly itemsScanned: number;
  readonly titleBodyMismatches: readonly TitleBodyMismatchFinding[];
  readonly crossRepoDuplicates: readonly CrossRepoDuplicateGroup[];
}
