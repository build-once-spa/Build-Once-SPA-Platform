import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountBioWorkbench } from '../bioApp.ts';

describe('examples/bio-imaging bioApp', () => {
  it('handles null root element safely and exports mountBioWorkbench', () => {
    assert.equal(typeof mountBioWorkbench, 'function');
    mountBioWorkbench(null);
  });
});
