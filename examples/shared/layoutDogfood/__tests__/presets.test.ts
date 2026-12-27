import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DOGFOOD_DEVICE_PRESETS,
  createInitialDogfoodState,
  parseRolePerspectiveId,
} from '../presets.ts';

describe('examples/shared layoutDogfood presets', () => {
  it('defines 5 canonical device presets, initial state, and role perspective validation', () => {
    assert.equal(DOGFOOD_DEVICE_PRESETS.length, 5);
    assert.deepEqual(createInitialDogfoodState(), {
      isOpen: false,
      activePresetId: null,
      simWidth: 1280,
      simHeight: 720,
      sweepResult: null,
    });
    assert.equal(parseRolePerspectiveId('staff'), 'staff');
    assert.equal(parseRolePerspectiveId('academic-researcher'), 'academic-researcher');
    assert.equal(parseRolePerspectiveId('invalid'), null);
  });
});
