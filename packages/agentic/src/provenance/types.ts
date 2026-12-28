/** Maps an informal prompt phrase or alias to its canonical context rule identifier or title. */
export interface SemanticEquivalenceEntry {
  readonly alias: string;
  readonly canonical: string;
}

/** Versioned (`1.0`) secret- and PII-free semantic equivalence ledger contract. */
export interface SemanticEquivalencesLedger {
  readonly schemaVersion: '1.0';
  readonly entries: readonly SemanticEquivalenceEntry[];
}

/** Single audited prompt-correction row recorded in a Markdown provenance ledger. */
export interface PromptCorrectionEntry {
  readonly date: string;
  readonly paraphrase: string;
  readonly status: string;
}

/** Configurable options for mining durable-rule signals from JSONL prompt history. */
export interface SignalMiningOptions {
  readonly inputPath?: string;
  readonly rawJsonl?: string;
  readonly outputPath?: string;
  readonly signals?: readonly string[];
  readonly redact?: boolean;
}

/** Single dated signal candidate extracted from a prompt history record. */
export interface SignalCandidate {
  readonly date: string;
  readonly text: string;
  readonly matchedSignals: readonly string[];
}

/** Deterministic summary report produced by `mineSignalsFromJsonl`. */
export interface SignalMiningReport {
  readonly schemaVersion: '1.0';
  readonly scannedRows: number;
  readonly skippedInvalidRows: number;
  readonly candidateCount: number;
  readonly signals: readonly string[];
  readonly candidates: readonly SignalCandidate[];
}
