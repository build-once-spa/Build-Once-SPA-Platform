import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOT_PHASE, BOOT_TRACE_STATUS } from '../bootPhaseDomains.ts';
import { BOOT_PHASES } from '../phaseRunner.ts';

describe('bootPhaseDomains', () => {
  it('freezes BOOT_PHASE with canonical 7-phase order', () => {
    assert.equal(Object.isFrozen(BOOT_PHASE), true);
    assert.deepEqual(Object.values(BOOT_PHASE), [...BOOT_PHASES]);
  });

  it('freezes BOOT_TRACE_STATUS with canonical trace outcome literals', () => {
    assert.equal(Object.isFrozen(BOOT_TRACE_STATUS), true);
    assert.deepEqual(Object.values(BOOT_TRACE_STATUS), ['ok', 'skipped', 'error']);
  });
});
