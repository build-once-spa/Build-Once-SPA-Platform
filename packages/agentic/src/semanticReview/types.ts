import type { SemanticReviewSeverity } from './severityEnums.ts';

/** Schema version literal for deterministic + semantic review pass artifacts. */
export type SemanticReviewSchemaVersion = '1.0.0';
/** Allowed severity levels for semantic review findings. */
export type { SemanticReviewSeverity };
/** Stable machine-readable error codes emitted by the semantic review pass. */
export type SemanticReviewErrorCode =
  | 'UNCONFIGURED_REVIEWER'
  | 'UNKNOWN_RUBRIC'
  | 'INVALID_RUBRIC_DEFINITION'
  | 'INVALID_EVIDENCE_INPUT'
  | 'SCHEMA_VALIDATION_FAILED'
  | 'REVIEWER_EXECUTION_FAILED'
  | 'SECRET_OR_PATH_LEAK';
/** Deterministic per-module metric input collected prior to model review. */
export interface EvidenceModuleMetricInput {
  readonly path: string;
  readonly loc: number;
  readonly churn: number;
  readonly exportedSymbols: number;
  readonly riskSignals?: readonly string[];
  readonly diffSnippet?: string;
}
/** Deterministic evidence selection bounds. */
export interface EvidenceSelectionOptions {
  readonly maxModules?: number;
  readonly maxDiffChars?: number;
  readonly minGravityScore?: number;
}
/** Ranked high-gravity module included in a deterministic evidence packet. */
export interface RankedEvidenceModule {
  readonly evidenceId: string;
  readonly path: string;
  readonly loc: number;
  readonly churn: number;
  readonly exportedSymbols: number;
  readonly riskSignals: readonly string[];
  readonly gravityScore: number;
  readonly diffSnippet?: string;
}
/** Aggregate deterministic metrics across all scanned modules (source of truth for scores). */
export interface DeterministicMetricsSummary {
  readonly totalModulesScanned: number;
  readonly selectedCount: number;
  readonly totalLoc: number;
  readonly totalChurn: number;
  readonly totalExportedSymbols: number;
  readonly riskSignalCount: number;
  readonly maxGravityScore: number;
}
/** Versioned, deterministic evidence packet passed to a semantic reviewer. */
export interface DeterministicEvidencePacket {
  readonly schemaVersion: SemanticReviewSchemaVersion;
  readonly packetId: string;
  readonly targetRef: string;
  readonly selectionPolicy: Required<EvidenceSelectionOptions>;
  readonly metrics: DeterministicMetricsSummary;
  readonly selectedEvidence: readonly RankedEvidenceModule[];
}
/** Single evaluation criterion inside a versioned semantic review rubric. */
export interface SemanticRubricCriterion {
  readonly id: string;
  readonly title: string;
  readonly weight: number;
  readonly guidance: string;
}
/** Versioned prompt and rubric definition for semantic review. */
export interface SemanticRubricDefinition {
  readonly schemaVersion: SemanticReviewSchemaVersion;
  readonly id: string;
  readonly version: string;
  readonly title: string;
  readonly description: string;
  readonly promptTemplate: string;
  readonly criteria: readonly SemanticRubricCriterion[];
}
/** Lookup interface for versioned semantic review rubrics. */
export interface SemanticRubricRegistry {
  register(rubric: SemanticRubricDefinition): void;
  get(id: string, version?: string): SemanticRubricDefinition;
  list(): readonly SemanticRubricDefinition[];
}
/** Individual semantic finding anchored to an evidenceId and rubric criterionId. */
export interface SemanticReviewFinding {
  readonly evidenceId: string;
  readonly path: string;
  readonly criterionId: string;
  readonly severity: SemanticReviewSeverity;
  readonly summary: string;
  readonly recommendation: string;
  readonly confidence: number;
}
/** Input payload delivered to an injectable `SemanticReviewerPort`. */
export interface SemanticReviewerRequest {
  readonly schemaVersion: SemanticReviewSchemaVersion;
  readonly rubric: SemanticRubricDefinition;
  readonly evidencePacket: DeterministicEvidencePacket;
}
/** Structured output returned by an injectable `SemanticReviewerPort`. */
export interface SemanticReviewerResponse {
  readonly modelId: string;
  readonly findings: readonly SemanticReviewFinding[];
  readonly reviewerNotes?: string;
}
/** Injectable reviewer port (use deterministic fakes in tests; real adapters in production). */
export interface SemanticReviewerPort {
  review(request: SemanticReviewerRequest): Promise<SemanticReviewerResponse>;
}
/** Audit log entry linking deterministic evidence metrics with rubric & model metadata. */
export interface SemanticReviewAuditLog {
  readonly schemaVersion: SemanticReviewSchemaVersion;
  readonly runId: string;
  readonly timestampIso: string;
  readonly rubricId: string;
  readonly rubricVersion: string;
  readonly packetId: string;
  readonly evidenceIds: readonly string[];
  readonly modelId: string;
  readonly deterministicMetrics: DeterministicMetricsSummary;
  readonly findingCount: number;
  readonly status: 'passed' | 'failed';
}
/** Complete output of `runSemanticReviewPass`. */
export interface SemanticReviewPassResult {
  readonly schemaVersion: SemanticReviewSchemaVersion;
  readonly ok: boolean;
  readonly rubricId: string;
  readonly rubricVersion: string;
  readonly evidencePacket: DeterministicEvidencePacket;
  readonly findings: readonly SemanticReviewFinding[];
  readonly auditLog: SemanticReviewAuditLog;
}
/** Options accepted by `runSemanticReviewPass`. */
export interface RunSemanticReviewOptions {
  readonly targetRef: string;
  readonly modules: readonly EvidenceModuleMetricInput[];
  readonly rubricId?: string;
  readonly rubricVersion?: string;
  readonly rubricRegistry?: SemanticRubricRegistry;
  readonly selection?: EvidenceSelectionOptions;
  readonly reviewer?: SemanticReviewerPort;
  readonly now?: () => Date;
  readonly runId?: string;
}
