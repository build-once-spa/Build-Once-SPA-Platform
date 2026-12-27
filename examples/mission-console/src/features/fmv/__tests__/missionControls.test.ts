import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindFmvTransport } from '../missionControls.ts';

describe('examples/mission-console fmv missionControls', () => {
  it('exports bindFmvTransport controller binder', () => {
    assert.equal(typeof bindFmvTransport, 'function');
  });
});
