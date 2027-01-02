import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('antiMetricsController', () => {
  it('passes valid input, writes deterministic JSON/MD artifacts, and fails closed on violations or bad inputs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-amg-'));
    try {
      const validFile = path.join(dir, 'valid.json');
      fs.writeFileSync(validFile, JSON.stringify({
        schemaVersion: '1.0',
        scope: 'ci-smoke',
        levelCandidates: [
          {
            subjectId: 'eng-1',
            targetLevel: 'L5',
            consecutiveQualifyingPeriods: 2,
            signalsUsed: ['design-impact', 'reliability-outcome'],
            includesRawCoachingAnchors: false,
            evaluationTrack: 'calibrated-official',
          },
        ],
      }));

      const passRes = await dispatchGovernanceCli(
        [
          'anti-metrics-guardrails',
          '--input',
          'valid.json',
          '--json',
          'out.json',
          '--md',
          'out.md',
        ],
        { cwd: dir },
      );
      assert.equal(passRes.ok, true);
      assert.equal(passRes.statusCode, 200);
      assert.equal(fs.existsSync(path.join(dir, 'out.json')), true);
      assert.equal(fs.existsSync(path.join(dir, 'out.md')), true);

      const badPolicyFile = path.join(dir, 'violation.json');
      fs.writeFileSync(badPolicyFile, JSON.stringify({
        scope: 'ci-smoke',
        levelCandidates: [
          {
            subjectId: 'eng-2',
            targetLevel: 'L5',
            consecutiveQualifyingPeriods: 1,
            signalsUsed: ['commit-count'],
            includesRawCoachingAnchors: true,
            evaluationTrack: 'calibrated-official',
          },
        ],
      }));

      const failRes = await dispatchGovernanceCli(
        ['anti-metrics-guardrails', '--input', 'violation.json'],
        { cwd: dir },
      );
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);

      const missingRes = await dispatchGovernanceCli(['anti-metrics-guardrails'], { cwd: dir });
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.exitCode, 2);

      const notFoundRes = await dispatchGovernanceCli(['anti-metrics-guardrails', '--input', 'nope.json'], { cwd: dir });
      assert.equal(notFoundRes.ok, false);
      assert.equal(notFoundRes.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
