import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindBioControls } from '../bioBindings.ts';

describe('examples/bio-imaging bioBindings', () => {
  it('exports bindBioControls event wiring helper', () => {
    assert.equal(typeof bindBioControls, 'function');
  });
});
