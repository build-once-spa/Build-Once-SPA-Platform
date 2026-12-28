/** Target skill repository classification per RFC-004 §4.13 ownership boundaries. */
export type SkillTargetHome = 'agentic' | 'overlay';

/** Supported local AI coding harness session log sources. */
export type SessionSourceKind = 'agy' | 'opencode';

/** Single parsed conversation utterance or action signal read from local history/transcripts. */
export interface MinedLogEntry {
  readonly source: SessionSourceKind;
  readonly sessionId: string;
  readonly timestamp: string;
  readonly role: 'user' | 'assistant' | 'tool';
  readonly text: string;
}

/** Counts of sensitive substrings scrubbed during redaction. */
export interface RedactionCounts {
  readonly tokens: number;
  readonly emails: number;
  readonly paths: number;
}

/** Heuristic workflow signature matching repeatable engineering patterns in session logs. */
export interface WorkflowSignature {
  readonly id: string;
  readonly title: string;
  readonly targetHome: SkillTargetHome;
  readonly roi: number;
  readonly effortDays: number;
  readonly rationale: string;
  readonly coveredBySkills: readonly string[];
  readonly keywords: readonly RegExp[];
}

/** Result returned by a read-only harness session scan. */
export interface SessionReadResult {
  readonly entries: readonly MinedLogEntry[];
  readonly skippedProtectedFiles: number;
}

/** Ranked repeatable workflow cluster eligible for promotion into a reusable skill. */
export interface SkillCandidate {
  readonly id: string;
  readonly title: string;
  readonly occurrences: number;
  readonly roi: number;
  readonly effortDays: number;
  readonly score: number;
  readonly targetHome: SkillTargetHome;
  readonly rationale: string;
  readonly evidenceSnippets: readonly string[];
  readonly sources: readonly SessionSourceKind[];
}

/** Deterministic conversation skill-mining report output. */
export interface SkillMiningReport {
  readonly schemaVersion: '1.0';
  readonly minOccurrences: number;
  readonly scannedEntries: number;
  readonly skippedProtectedFiles: number;
  readonly redactionCounts: RedactionCounts;
  readonly existingSkills: readonly string[];
  readonly deduplicatedExisting: readonly string[];
  readonly candidates: readonly SkillCandidate[];
}

/** Options controlling read-only skill mining over agy and OpenCode session directories. */
export interface SkillMinerOptions {
  readonly agyDir?: string;
  readonly openCodeDir?: string;
  readonly overlaySkillsDir?: string;
  readonly bundledSkillsDir?: string;
  readonly existingSkills?: readonly string[];
  readonly minOccurrences?: number;
}
