import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateCheckpointGate,
  evaluateCheckpointGatePayload,
  hasCheckpointMarkerTriplet,
} from '../checkpointGate.ts';

describe('checkpointGate unit behavior', () => {
  it('validates ordered Running/Why/Next triplets and detects missing or empty markers', () => {
    const valid = hasCheckpointMarkerTriplet(
      '**Running:** Reading config\n**Why:** Verify defaults\n**Next:** Write tests',
    );
    assert.deepEqual(valid, { ok: true, missingMarkers: [] });

    const inlineValid = hasCheckpointMarkerTriplet(
      '**Running:** Read X · **Why:** Check Y · **Next:** Edit Z',
    );
    assert.deepEqual(inlineValid, { ok: true, missingMarkers: [] });

    const outOfOrder = hasCheckpointMarkerTriplet('**Next:** First\n**Why:** Second\n**Running:** Third');
    assert.equal(outOfOrder.ok, false);
    assert.deepEqual(outOfOrder.missingMarkers, ['Why:', 'Next:']);

    const emptyRunning = hasCheckpointMarkerTriplet('**Running:**   \n**Why:** Valid\n**Next:** Valid');
    assert.equal(emptyRunning.ok, false);
    assert.deepEqual(emptyRunning.missingMarkers, ['Running:']);
  });

  it('exempts zero-tool turns and allows one checkpoint block per parallel batch', () => {
    const zeroTool = evaluateCheckpointGate({ assistantText: 'Direct Q&A answer.', toolCalls: 0 });
    assert.equal(zeroTool.decision, 'allow');
    assert.equal(zeroTool.code, 'ZERO_TOOL_EXEMPT');
    assert.equal(zeroTool.failOpen, false);

    const parallelBatch = evaluateCheckpointGate({
      assistantText: '**Running:** Reading 4 files\n**Why:** Inspect contracts\n**Next:** Implement compose',
      toolCalls: ['read_file', 'read_file', 'read_file', 'read_file'],
    });
    assert.equal(parallelBatch.decision, 'allow');
    assert.equal(parallelBatch.code, 'CHECKPOINT_PRESENT');
    assert.equal(parallelBatch.toolCallCount, 4);
  });

  it('denies missing markers deterministically and fails open only on malformed hook payloads', () => {
    const missingFromValidPayload = evaluateCheckpointGatePayload(
      JSON.stringify({ tool_name: 'read_file', last_assistant_message: 'Reading silently.' }),
    );
    assert.equal(missingFromValidPayload.decision, 'deny');
    assert.equal(missingFromValidPayload.ok, false);
    assert.equal(missingFromValidPayload.failOpen, false);
    assert.equal(missingFromValidPayload.code, 'MISSING_CHECKPOINT_MARKERS');

    for (const malformed of [
      'not-json',
      '',
      42,
      null,
      { toolCalls: 'bad' },
      { tool_name: 'edit_file', assistantText: 123 },
    ]) {
      const res = evaluateCheckpointGatePayload(malformed);
      assert.equal(res.decision, 'allow');
      assert.equal(res.failOpen, true);
      assert.equal(res.code, 'MALFORMED_HOOK_PAYLOAD');
    }
  });
});
