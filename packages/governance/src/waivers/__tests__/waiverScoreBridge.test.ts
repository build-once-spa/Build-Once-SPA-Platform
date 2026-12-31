import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { RfcRuleSpec, RfcScoreFinding } from '#rfc/types/score.ts';
import { applyWaiversToScoreFindings } from '#waivers/waiverScoreBridge.ts';

const makeRule = (id: string, astRule?: string): RfcRuleSpec => ({
  id,
  rfc: 'RFC-001',
  section: '§3',
  title: id,
  docUrl: 'https://example.com',
  tier: 'MUST',
  weight: 10,
  appliesTo: ['**/*.ts'],
  engine: 'ast',
  ...(astRule ? { astRule } : {}),
  why: 'test',
  fixSuggestion: 'fix',
});

const makeFinding = (ruleId: string, file: string): RfcScoreFinding => ({
  ruleId,
  rfc: 'RFC-001',
  section: '§3',
  tier: 'MUST',
  engine: 'ast',
  blocking: true,
  file,
  line: 1,
  message: 'violation',
  why: 'test',
  fixSuggestion: 'fix',
  docUrl: 'https://example.com',
  penalty: 10,
});

describe('applyWaiversToScoreFindings', () => {
  it('suppresses scoped findings for active waivers and emits fail-closed findings for expired waivers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waiver-score-'));
    fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.build-once/waivers.json'),
      JSON.stringify({
        waivers: [
          {
            ruleId: 'no-any',
            scope: 'src/legacy/**',
            owner: '@alice',
            reason: 'Active shim waiver',
            issueUrl: '#12',
            expiresAt: '2026-07-01T00:00:00Z',
          },
        ],
      }),
    );

    const rulesById = new Map([['RFC-001-NO-ANY', makeRule('RFC-001-NO-ANY', 'no-any')]]);
    const findings = [
      makeFinding('RFC-001-NO-ANY', 'src/legacy/shim.ts'),
      makeFinding('RFC-001-NO-ANY', 'src/core/app.ts'),
    ];

    const activeRes = applyWaiversToScoreFindings({
      rootDir: dir,
      findings,
      rulesById,
      now: new Date('2026-06-01T00:00:00Z'),
    });
    assert.equal(activeRes.ok, true);
    assert.equal(activeRes.findings.length, 1);
    assert.equal(activeRes.findings[0]?.file, 'src/core/app.ts');
    assert.equal(activeRes.waiverTelemetry?.suppressedCount, 1);

    const expiredRes = applyWaiversToScoreFindings({
      rootDir: dir,
      findings,
      rulesById,
      now: new Date('2026-08-01T00:00:00Z'),
    });
    assert.equal(expiredRes.ok, false);
    assert.ok(expiredRes.findings.some((f) => f.ruleId === 'RFC-004-WAIVER-AND-DISPUTE-GOVERNANCE' && f.blocking));
  });
});
