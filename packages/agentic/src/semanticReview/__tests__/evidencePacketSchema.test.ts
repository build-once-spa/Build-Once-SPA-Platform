import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA,
  SEMANTIC_REVIEW_SCHEMA_VERSION,
} from '../evidencePacketSchema.ts';

describe('evidencePacketSchema', () => {
  it('defines versioned 1.0.0 evidence packet schema properties', () => {
    assert.equal(SEMANTIC_REVIEW_SCHEMA_VERSION, '1.0.0');
    assert.equal(SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA.title, 'DeterministicEvidencePacket');
    assert.ok(SEMANTIC_EVIDENCE_PACKET_JSON_SCHEMA.required.includes('selectedEvidence'));
  });
});
