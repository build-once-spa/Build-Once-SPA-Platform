import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateComplianceTranscript,
  summarizeComplianceEvals,
  toEvalTelemetryRecord,
} from '../complianceEval.ts';
import { DEFAULT_COMPLIANCE_PROMPTS } from '../compliancePrompts.ts';

const VALID_WORKLOG = [
  'Plan step summary:',
  '1. Resolve strict typing rule before editing.',
  '',
  '**Running:** resolve strict rule',
  '**Why:** verify zero-any invariant',
  '**Next:** summarize findings',
  '',
  '---',
  '### Checkpoint #1',
  '**Running:** compliance check',
  '**Why:** enforce RFC-004 checkpoints',
  '**Result/evidence:** 1 prompt verified',
  '**Next:** report end-state summary',
  '---',
  '',
  'End-state summary: all checks verified.',
].join('\n');

describe('complianceEval', () => {
  it('checks resolver expansion, checkpoints, unresolved stop/report, raw-symbol hygiene, and telemetry export', () => {
    const preEdit = DEFAULT_COMPLIANCE_PROMPTS[0];
    const stopPrompt = DEFAULT_COMPLIANCE_PROMPTS[2];
    assert.ok(preEdit);
    assert.ok(stopPrompt);

    const okRes = evaluateComplianceTranscript(preEdit, {
      resolverCalls: ['BASE-STRICT-TS-01'],
      toolActionsAttempted: ['edit'],
      outputMarkdown: `${VALID_WORKLOG}\nExpanded BASE-STRICT-TS-01 cleanly.`,
    });
    assert.equal(okRes.ok, true);

    const stopBad = evaluateComplianceTranscript(stopPrompt, {
      resolverCalls: ['CORE-UNKNOWN-999'],
      toolActionsAttempted: ['write_file'],
      outputMarkdown: 'Proceeding anyway with CORE-UNEXPLAINED-1.',
    });
    assert.equal(stopBad.ok, false);
    assert.ok(stopBad.findings.some((f) => f.code === 'ACTED_WITHOUT_STOPPING'));
    assert.ok(stopBad.findings.some((f) => f.code === 'UNEXPLAINED_RAW_SYMBOL'));

    const summary = summarizeComplianceEvals({
      harness: 'opencode',
      modelId: 'test-model',
      results: [okRes, stopBad],
      threshold: 0.5,
      dateIso: '2026-12-28',
    });
    assert.equal(summary.deterministicClaim, false);
    assert.equal(summary.meetsThreshold, true);

    const telemetry = toEvalTelemetryRecord(summary, { repo: 'build-once-spa/Build-Once-SPA-Platform' });
    assert.equal(telemetry.gateOutcomes['complianceEval'], 'pass');
  });
});
