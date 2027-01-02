import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkNearDuplicateSkills, evaluateExemptions } from '../exemptionChecks.ts';

describe('inventory exemptionChecks', () => {
  it('detects invalid exemptions, expired exemptions, and near-duplicate skills', () => {
    const ex = evaluateExemptions(
      [
        {
          target: '',
          owner: '@bbcawodu',
          reason: 'bad',
          expiry: '2027-01-01',
        },
        {
          target: 's1',
          owner: '@bbcawodu',
          reason: 'old',
          expiry: '2025-01-01',
        },
      ],
      new Date('2026-12-28T00:00:00Z'),
      'error',
    );
    assert.equal(ex.active.length, 0);
    assert.equal(ex.findings.map((f) => f.code).join(','), 'INVALID_EXEMPTION,EXPIRED_EXEMPTION');

    const dups = checkNearDuplicateSkills([
      {
        id: 'skill-a', kind: 'skill', description: 'Audits TypeScript modules and checks exports',
        sourcePath: 'skills/skill-a/SKILL.md', entryPoints: [], referencedPaths: [],
        pins: [], installTargets: [], mappedTasks: [], status: 'active', lastAudit: null,
      },
      {
        id: 'skill-b', kind: 'skill', description: 'Audits TypeScript modules and checks exports',
        sourcePath: 'skills/skill-b/SKILL.md', entryPoints: [], referencedPaths: [],
        pins: [], installTargets: [], mappedTasks: [], status: 'active', lastAudit: null,
      },
    ], 0.75, 'error');
    assert.equal(dups.length, 1);
    assert.equal(dups[0]?.code, 'NEAR_DUPLICATE_SKILL');
  });
});
