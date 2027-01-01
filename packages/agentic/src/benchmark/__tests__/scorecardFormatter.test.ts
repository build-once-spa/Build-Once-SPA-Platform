import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatParityScorecardMarkdown } from '../scorecardFormatter.ts';

describe('benchmark scorecardFormatter', () => {
  it('formats markdown table and diagnostics for failed suites', () => {
    const md = formatParityScorecardMarkdown({
      schemaVersion: '1.0.0',
      timestamp: '2027-01-01T00:00:00.000Z',
      baseUrl: 'http://127.0.0.1:4000',
      apiStyle: 'openai-chat',
      egressPolicy: 'local-only',
      overallPassed: false,
      suites: [
        {
          suite: 'tool-calling',
          passed: false,
          scorePct: 50,
          targetLabel: '>= 98% JSON validity',
          samples: 2,
          passedSamples: 1,
          p50LatencyMs: 12,
          p95LatencyMs: 15,
          details: ['sample[1] failed'],
        },
      ],
    });
    assert.match(md, /\*\*Status:\*\* FAIL/);
    assert.match(md, /## Diagnostics/);
    assert.match(md, /sample\[1\] failed/);
  });
});
