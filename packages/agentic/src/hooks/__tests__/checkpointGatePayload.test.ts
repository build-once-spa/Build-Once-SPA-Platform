import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateCheckpointGatePayload } from '../checkpointGatePayload.ts';

describe('checkpointGatePayload', () => {
  it('fails open on malformed JSON and enforces markers on valid payloads', () => {
    const malformed = evaluateCheckpointGatePayload('{not-json');
    assert.equal(malformed.ok, true);
    assert.equal(malformed.failOpen, true);

    const denied = evaluateCheckpointGatePayload({
      toolName: 'edit_file',
      assistantText: 'Missing markers',
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, 'MISSING_CHECKPOINT_MARKERS');
  });
});
