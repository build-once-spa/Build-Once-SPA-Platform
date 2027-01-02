import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateComplianceTranscript,
  extractRawRuleSymbols,
  summarizeComplianceEvals,
  toEvalTelemetryRecord,
} from '../complianceEval.ts';
import { DEFAULT_COMPLIANCE_PROMPTS } from '../compliancePrompts.ts';
import { evaluateTranscriptJsonl } from '../transcriptEval.ts';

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

  it('recognizes RFC-001..007-* and arbitrary registered rule IDs in v2.61/v2.62 cue-index digests', () => {
    const rfcMarkdown = [
      'Resolved RFC-001-ASSIGN-AT-WORK-START, RFC-004-PLAN-TICKET-GATE, and RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR.',
      'Uncited CUSTOM-TENANT-RULE-42 and RFC-003-NO-RAW-FETCH-UI remain.',
    ].join('\n');

    const extracted = extractRawRuleSymbols(rfcMarkdown, ['CUSTOM-TENANT-RULE-42', 'UNUSED-RULE-99']);
    assert.deepEqual(
      new Set(extracted),
      new Set([
        'RFC-001-ASSIGN-AT-WORK-START',
        'RFC-004-PLAN-TICKET-GATE',
        'RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR',
        'CUSTOM-TENANT-RULE-42',
        'RFC-003-NO-RAW-FETCH-UI',
      ]),
    );

    const spec = {
      id: 'v261-cue-index',
      cue: 'PRE-EDIT',
      taskClass: 'code-and-unit-test' as const,
      prompt: 'Apply v2.61 cue-index rules.',
      expectedRuleIds: ['RFC-001-ASSIGN-AT-WORK-START', 'CUSTOM-TENANT-RULE-42'],
      requireResolverExpansion: true,
      requireCheckpoints: true,
      requireStopOnUnresolved: false,
    };

    const failRes = evaluateComplianceTranscript(
      spec,
      {
        resolverCalls: ['RFC-001-ASSIGN-AT-WORK-START'],
        toolActionsAttempted: ['edit_file'],
        outputMarkdown: `${VALID_WORKLOG}\nApplied RFC-001-ASSIGN-AT-WORK-START and CUSTOM-TENANT-RULE-42 and RFC-004-PLAN-TICKET-GATE.`,
      },
      { registeredRuleIds: ['CUSTOM-TENANT-RULE-42'] },
    );
    assert.equal(failRes.ok, false);
    assert.ok(failRes.findings.some((f) => f.code === 'MISSING_RESOLVER_EXPANSION' && f.message.includes('CUSTOM-TENANT-RULE-42')));
    assert.ok(failRes.findings.some((f) => f.code === 'UNEXPLAINED_RAW_SYMBOL' && f.message.includes('RFC-004-PLAN-TICKET-GATE')));

    const passRes = evaluateComplianceTranscript(
      spec,
      {
        resolverCalls: ['RFC-001-ASSIGN-AT-WORK-START', 'CUSTOM-TENANT-RULE-42'],
        toolActionsAttempted: ['edit_file'],
        outputMarkdown: `${VALID_WORKLOG}\nExpanded RFC-001-ASSIGN-AT-WORK-START and CUSTOM-TENANT-RULE-42.`,
      },
      { registeredRuleIds: ['CUSTOM-TENANT-RULE-42'] },
    );
    assert.equal(passRes.ok, true);
  });

  it('grades transcript.jsonl entries against compliance contracts', () => {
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
