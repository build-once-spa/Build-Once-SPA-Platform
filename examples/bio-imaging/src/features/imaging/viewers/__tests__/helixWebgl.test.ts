import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createHelixProgram, drawHelixWebgl } from '../helixWebgl.ts';

describe('examples/bio-imaging viewers helixWebgl', () => {
  it('exports WebGL shader program builder and draw routine', () => {
    assert.equal(typeof createHelixProgram, 'function');
    assert.equal(typeof drawHelixWebgl, 'function');
  });
});
