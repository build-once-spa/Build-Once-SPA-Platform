import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA,
  SEMANTIC_REVIEW_RESULT_JSON_SCHEMA,
  SEMANTIC_REVIEW_SCHEMA_VERSION,
} from '../jsonSchema.ts';

describe('semanticReview jsonSchema', () => {
  it('exposes versioned 1.0.0 JSON Schemas for evidence packets and review results', () => {
    assert.equal(SEMANTIC_REVIEW_SCHEMA_VERSION, '1.0.0');
    assert.equal(SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA.properties.schemaVersion.const, '1.0.0');
    assert.equal(SEMANTIC_REVIEW_RESULT_JSON_SCHEMA.properties.schemaVersion.const, '1.0.0');
    assert.ok(SEMANTIC_REVIEW_RESULT_JSON_SCHEMA.required.includes('auditLog'));
  });
});
