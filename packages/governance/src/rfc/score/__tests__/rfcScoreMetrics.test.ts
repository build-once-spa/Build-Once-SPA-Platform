import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import {
  buildRfcBreakdown,
  computeDeterministicPenalty,
  evaluateGraphCycleFindings,
  evaluateProductSpecFindings,
  writeRfcScoreArtifacts,
} from '../rfcScoreMetrics.ts';

describe('rfcScoreMetrics', () => {
  it('caps per-rule penalties at 2x weight and builds RFC breakdowns', () => {
    const rule = FALLBACK_RFC_MANIFEST.rules[0];
    assert.ok(rule);
    const rulesById = new Map([[rule.id, rule]]);
    const finding = {
      ruleId: rule.id, rfc: rule.rfc, section: rule.section, tier: rule.tier, engine: 'ast' as const,
      blocking: true, file: 'src/a.ts', line: 1, message: 'm', why: 'w', fixSuggestion: 'f', docUrl: 'u', penalty: 15,
    };

    const penalty = computeDeterministicPenalty([finding, finding, finding], rulesById);
    assert.equal(penalty, 30);

    const breakdown = buildRfcBreakdown([rule], [finding, finding]);
    assert.equal(breakdown[0]?.mustFindings, 2);
    assert.equal(breakdown[0]?.penalty, 30);
  });

  it('evaluates graph/product-spec findings and writes markdown & sarif artifacts', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-score-metrics-'));
    try {
      assert.deepEqual(evaluateGraphCycleFindings(FALLBACK_RFC_MANIFEST.rules, [], { rootDir: dir }, false), []);
      assert.deepEqual(evaluateProductSpecFindings(dir, false), []);

      writeRfcScoreArtifacts(
        {
          ok: true, status: 'pass', score: 100, failUnder: 85, warnUnder: 95, warnOnly: false,
          manifestVersion: 'v2.48', manifestSource: 'local', manifestSourceMode: 'local',
          filesEvaluated: 0, mustFindings: 0, shouldFindings: 0, advisoryFindings: 0, breakdown: [], findings: [],
        },
        { rootDir: dir, markdownOut: 'out/score.md', sarifOut: 'out/score.sarif' },
      );
      assert.equal(fs.existsSync(path.join(dir, 'out/score.md')), true);
      assert.equal(fs.existsSync(path.join(dir, 'out/score.sarif')), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
