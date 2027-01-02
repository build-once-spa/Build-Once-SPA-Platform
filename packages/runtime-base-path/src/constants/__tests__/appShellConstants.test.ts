import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APP_SHELL_MODE } from '../appShellConstants.ts';

describe('appShellConstants', () => {
  it('freezes APP_SHELL_MODE with all supported shell strategies', () => {
    assert.equal(Object.isFrozen(APP_SHELL_MODE), true);
    assert.deepEqual(Object.values(APP_SHELL_MODE), ['prerender', 'delayed', 'canvas-only']);
  });
});
