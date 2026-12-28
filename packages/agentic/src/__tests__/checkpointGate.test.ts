import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateCheckpointGate,
  evaluateCheckpointGatePayload,
} from '../hooks/index.ts';

describe('CORE-CHECKPOINT-GATE incident regression & @build-once-spa/agentic/hooks contract', () => {
  it('denies 5 consecutive silent tool batches and allows a valid checkpointed parallel batch', () => {
    const silentBatches = [
      { assistantText: '', toolCalls: ['read_file'] },
      { assistantText: 'Let me check the files first.', toolCalls: ['read_file', 'read_file'] },
      { assistantText: '**Running:** Auditing repo', toolCalls: ['run_command'] },
      { assistantText: '**Running:** Drafting ticket\n**Why:** Track work', toolCalls: ['run_command'] },
      { assistantText: 'Still investigating...', toolCalls: ['read_file', 'run_command', 'read_file'] },
    ];

    for (const [idx, batch] of silentBatches.entries()) {
      const res = evaluateCheckpointGate(batch);
      assert.equal(res.decision, 'deny', `Silent batch #${idx + 1} must be denied`);
      assert.equal(res.ok, false);
      assert.equal(res.failOpen, false);
      assert.equal(res.code, 'MISSING_CHECKPOINT_MARKERS');
    }

    const validParallelBatch = evaluateCheckpointGate({
      assistantText: [
        '**Running:** Inspecting 5 files in parallel',
        '**Why:** Verify contracts for read-only audit before drafting ticket',
        '**Next:** Report findings and open ticket',
      ].join('\n'),
      toolCalls: ['read_file', 'read_file', 'read_file', 'read_file', 'read_file'],
    });
    assert.equal(validParallelBatch.decision, 'allow');
    assert.equal(validParallelBatch.ok, true);
    assert.equal(validParallelBatch.failOpen, false);
    assert.equal(validParallelBatch.code, 'CHECKPOINT_PRESENT');
    assert.equal(validParallelBatch.toolCallCount, 5);
  });

  it('enforces read-only and ticket-drafting tool calls via raw hook payload without failing open on missing markers', () => {
    const denied = evaluateCheckpointGatePayload(
      JSON.stringify({
        tool_calls: ['gh_issue_create'],
        assistant_text: 'Creating the issue now.',
      }),
    );
    assert.equal(denied.decision, 'deny');
    assert.equal(denied.failOpen, false);
    assert.deepEqual(denied.missingMarkers, ['Running:', 'Why:', 'Next:']);

    const malformed = evaluateCheckpointGatePayload('{broken');
    assert.equal(malformed.decision, 'allow');
    assert.equal(malformed.failOpen, true);
    assert.equal(malformed.code, 'MALFORMED_HOOK_PAYLOAD');
  });
});
