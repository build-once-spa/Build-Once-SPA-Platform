import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleRfcScore } from '../rfcScoreController.ts';

describe('rfcScoreController', () => {
  it('forwards CLI flags/resolveEnv to runRfcScore and maps failing gates to HTTP 422', async () => {
    let sawResolveEnv = false;
    const failRes = await handleRfcScore({
      command: 'rfc-score',
      flags: { compact: true, language: 'python' },
      cwd: '.',
      services: createGovernanceServices({
        runRfcScore: async (opts) => {
          sawResolveEnv = typeof opts.resolveEnv === 'function';
          return {
            ok: false, status: 'fail', score: 70, failUnder: 85, warnUnder: 95, warnOnly: false,
            manifestVersion: 'v2.48', manifestSource: 's', manifestSourceMode: 'local',
            filesEvaluated: 1, mustFindings: 1, shouldFindings: 0, advisoryFindings: 0, breakdown: [], findings: [],
          };
        },
      }),
    });
    assert.equal(sawResolveEnv, true);
    assert.equal(failRes.statusCode, 422);
    assert.match(failRes.rawText ?? '', /^FAIL rfc-score: 70\/100/);

    const badLang = await handleRfcScore({
      command: 'rfc-score',
      flags: { language: 'cobol' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badLang.statusCode, 400);
  });
});
