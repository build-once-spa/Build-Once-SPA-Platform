/** Current schema version for deterministic + semantic review pass artifacts. */
export const SEMANTIC_REVIEW_SCHEMA_VERSION = '1.0.0' as const;

/** Versioned JSON Schema (`1.0.0`) for `DeterministicEvidencePacket`. */
export const SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://build-once-spa.dev/schemas/semantic-evidence-packet/${SEMANTIC_REVIEW_SCHEMA_VERSION}.json`,
  title: 'DeterministicEvidencePacket',
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'packetId', 'targetRef', 'selectionPolicy', 'metrics', 'selectedEvidence'],
  properties: {
    schemaVersion: { const: SEMANTIC_REVIEW_SCHEMA_VERSION },
    packetId: { type: 'string', minLength: 1 },
    targetRef: { type: 'string', minLength: 1 },
    selectionPolicy: {
      type: 'object',
      additionalProperties: false,
      required: ['maxModules', 'maxDiffChars', 'minGravityScore'],
      properties: {
        maxModules: { type: 'integer', minimum: 0 },
        maxDiffChars: { type: 'integer', minimum: 0 },
        minGravityScore: { type: 'number' },
      },
    },
    metrics: {
      type: 'object',
      additionalProperties: false,
      required: [
        'totalModulesScanned',
        'selectedCount',
        'totalLoc',
        'totalChurn',
        'totalExportedSymbols',
        'riskSignalCount',
        'maxGravityScore',
      ],
      properties: {
        totalModulesScanned: { type: 'integer', minimum: 0 },
        selectedCount: { type: 'integer', minimum: 0 },
        totalLoc: { type: 'number', minimum: 0 },
        totalChurn: { type: 'number', minimum: 0 },
        totalExportedSymbols: { type: 'number', minimum: 0 },
        riskSignalCount: { type: 'integer', minimum: 0 },
        maxGravityScore: { type: 'number', minimum: 0 },
      },
    },
    selectedEvidence: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['evidenceId', 'path', 'loc', 'churn', 'exportedSymbols', 'riskSignals', 'gravityScore'],
        properties: {
          evidenceId: { type: 'string', minLength: 1 },
          path: { type: 'string', minLength: 1 },
          loc: { type: 'number', minimum: 0 },
          churn: { type: 'number', minimum: 0 },
          exportedSymbols: { type: 'number', minimum: 0 },
          riskSignals: { type: 'array', items: { type: 'string' } },
          gravityScore: { type: 'number', minimum: 0 },
          diffSnippet: { type: 'string' },
        },
      },
    },
  },
} as const;

/** Versioned JSON Schema (`1.0.0`) for `SemanticReviewPassResult`. */
export const SEMANTIC_REVIEW_RESULT_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://build-once-spa.dev/schemas/semantic-review-result/${SEMANTIC_REVIEW_SCHEMA_VERSION}.json`,
  title: 'SemanticReviewPassResult',
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'ok', 'rubricId', 'rubricVersion', 'evidencePacket', 'findings', 'auditLog'],
  properties: {
    schemaVersion: { const: SEMANTIC_REVIEW_SCHEMA_VERSION },
    ok: { type: 'boolean' },
    rubricId: { type: 'string', minLength: 1 },
    rubricVersion: { type: 'string', minLength: 1 },
    evidencePacket: SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA,
    findings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['evidenceId', 'path', 'criterionId', 'severity', 'summary', 'recommendation', 'confidence'],
        properties: {
          evidenceId: { type: 'string', minLength: 1 },
          path: { type: 'string', minLength: 1 },
          criterionId: { type: 'string', minLength: 1 },
          severity: { enum: ['info', 'low', 'medium', 'high', 'critical'] },
          summary: { type: 'string', minLength: 1 },
          recommendation: { type: 'string', minLength: 1 },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
      },
    },
    auditLog: {
      type: 'object',
      additionalProperties: false,
      required: [
        'schemaVersion',
        'runId',
        'timestampIso',
        'rubricId',
        'rubricVersion',
        'packetId',
        'evidenceIds',
        'modelId',
        'deterministicMetrics',
        'findingCount',
        'status',
      ],
      properties: {
        schemaVersion: { const: SEMANTIC_REVIEW_SCHEMA_VERSION },
        runId: { type: 'string', minLength: 1 },
        timestampIso: { type: 'string', minLength: 1 },
        rubricId: { type: 'string', minLength: 1 },
        rubricVersion: { type: 'string', minLength: 1 },
        packetId: { type: 'string', minLength: 1 },
        evidenceIds: { type: 'array', items: { type: 'string', minLength: 1 } },
        modelId: { type: 'string', minLength: 1 },
        deterministicMetrics: SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA.properties.metrics,
        findingCount: { type: 'integer', minimum: 0 },
        status: { enum: ['passed', 'failed'] },
      },
    },
  },
} as const;
