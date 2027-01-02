import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RfcScoreReport } from '@build-once-spa/governance/rfc';
import { createServices } from '#deploy-cli/services/createServices';
import { rfcScoreController } from '../rfcScoreController.ts';

function makeReport(overrides: Partial<RfcScoreReport> = {}): RfcScoreReport {
  return {
    ok: true,
    status: 'pass',
    score: 98,
    failUnder: 85,
    warnUnder: 95,
    warnOnly: false,
    manifestVersion: '2.48',
    manifestSourceMode: 'local',
    manifestSource: 'manifest.json',
    filesEvaluated: 10,
    mustFindings: 0,
    shouldFindings: 0,
    advisoryFindings: 0,
    breakdown: [],
    findings: [],
    ...overrides,
  };
}

describe('deploy-cli controllers rfcScoreController', () => {
  it('formats RFC score reports as JSON or Markdown and returns 422 on failed gate', async () => {
    const passDeps = await createServices({
      runRfcScore: async () => makeReport(),
    });
    const ok = await rfcScoreController({
      command: 'rfc-score',
      flags: { format: 'markdown' },
      cwd: process.cwd(),
      dependencies: passDeps,
    });
    assert.equal(ok.statusCode, 200);
    assert.ok((ok.rawText ?? '').includes('98/100'));

    const failDeps = await createServices({
      runRfcScore: async () => makeReport({
        ok: false,
        status: 'fail',
        score: 60,
        mustFindings: 2,
      }),
    });
    const fail = await rfcScoreController({
      command: 'rfc-score',
      flags: {},
      cwd: process.cwd(),
      dependencies: failDeps,
    });
    assert.equal(fail.statusCode, 422);
  });
});
