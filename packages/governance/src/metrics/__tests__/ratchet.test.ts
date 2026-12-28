import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateInvariantRatchet } from '../ratchet.ts';

describe('ratchet', () => {
  it('leaves legacy baseline issues untouched and fails with line annotations on net-new regressions', () => {
    const baseline = {
      cycles: ['src/a.ts -> src/b.ts'],
      oversizedFiles: ['src/legacy.ts:1'],
      duplicateDeps: ['lodash@4'],
      hotfixCount: 2,
      typeSuppressions: ['src/legacy.ts:42'],
    };

    const neutral = evaluateInvariantRatchet({
      scope: 'repo',
      baseline,
      current: { ...baseline },
    });
    assert.equal(neutral.schemaVersion, '1.0');
    assert.equal(neutral.ok, true);
    assert.equal(neutral.legacyUntouched, 6);
    assert.equal(neutral.regressions.length, 0);

    const regressed = evaluateInvariantRatchet({
      scope: 'repo',
      baseline,
      current: {
        ...baseline,
        oversizedFiles: [...baseline.oversizedFiles, 'src/newBig.ts:1'],
        typeSuppressions: [...baseline.typeSuppressions, 'src/newMod.ts:19'],
        hotfixCount: 3,
      },
    });
    assert.equal(regressed.ok, false);
    assert.equal(regressed.regressions.length, 3);
    assert.match(regressed.regressions[0]?.message ?? '', /^src\/newBig\.ts:1:/);
    assert.match(regressed.regressions[1]?.message ?? '', /^src\/newMod\.ts:19:/);
    assert.equal(regressed.regressions[2]?.category, 'hotfix-trend');
  });
});
