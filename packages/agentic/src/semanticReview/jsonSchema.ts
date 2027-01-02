import {
  SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA,
  SEMANTIC_REVIEW_SCHEMA_VERSION,
} from './evidencePacketSchema.ts';

export { SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA, SEMANTIC_REVIEW_SCHEMA_VERSION };

/** Versioned JSON Schema (`1.0.0`) for `SemanticReviewPassResult`. */
export const SEMANTIC_REVIEW_RESULT_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://build-once-spa.dev/schemas/semantic-review-result/${SEMANTIC_REVIEW_SCHEMA_VERSION}.json`,
  title: 'SemanticReviewPassResult',
  type: 'object',
  additionalProperties: false,
  required: [
    'schemaVersion',
    'ok',
    'rubricId',
    'rubricVersion',
    'evidencePacket',
    'findings',
    'auditLog',
  ],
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
        required: [
          'evidenceId',
          'path',
          'criterionId',
          'severity',
          'summary',
          'recommendation',
          'confidence',
        ],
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
