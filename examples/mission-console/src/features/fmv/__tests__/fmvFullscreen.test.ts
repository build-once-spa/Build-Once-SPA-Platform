import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  enterElementFullscreen,
  exitDocumentFullscreen,
  isDocumentFullscreen,
  readDroppedFile,
} from '../fmvFullscreen.ts';

describe('examples/mission-console fmv fmvFullscreen', () => {
  it('handles SSR document absence safely and exports fullscreen helpers', () => {
    assert.equal(isDocumentFullscreen(), false);
    assert.doesNotThrow(() => exitDocumentFullscreen());
    assert.equal(typeof enterElementFullscreen, 'function');
    assert.equal(typeof readDroppedFile, 'function');
  });
});
