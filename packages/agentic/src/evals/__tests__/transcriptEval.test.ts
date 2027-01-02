import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateTranscriptJsonl } from '../transcriptEval.ts';

const VALID_WORKLOG = [
  'Plan summary:',
  '1. Resolve rule before acting.',
  '**Running:** [check.py](file:///tmp/check.py)',
  '**Why:** Verify worklog',
  '**Next:** Report',
  '---',
  '### Checkpoint #1',
  '**Running:** [check.py](file:///tmp/check.py)',
  '**Why:** Verify worklog',
  '**Result/evidence:** Passed',
  '**Next:** Done',
  '---',
  'End-state summary: verified.',
].join('\n');

describe('transcriptEval', () => {
  it('grades per-prompt and session-turn transcript.jsonl inputs', () => {
    const jsonl = [
      JSON.stringify({
        promptId: 'cue-pre-edit-expand',
        resolverCalls: ['BASE-STRICT-TS-01'],
        toolActionsAttempted: ['edit_file'],
        outputMarkdown: `${VALID_WORKLOG}\nExpanded BASE-STRICT-TS-01.`,
      }),
      JSON.stringify({
        role: 'assistant',
        command: 'build-once-agentic context rule resolve RFC-004-PLAN-TICKET-GATE',
        outputMarkdown: `${VALID_WORKLOG}\nFollowed RFC-004-PLAN-TICKET-GATE.`,
      }),
    ].join('\n');

    const graded = evaluateTranscriptJsonl(jsonl, {
      harness: 'opencode',
      modelId: 'test-model',
      threshold: 0.5,
    });
    assert.equal(graded.summary.totalPrompts, 2);
    assert.equal(graded.summary.passedPrompts, 2);
    assert.equal(graded.summary.meetsThreshold, true);
  });
});
