import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SHELL_NAV_LABELS,
  SHELL_NAV_LABEL_KEY,
  isShellNavLabelKey,
  resolveShellNavLabel,
} from '../shellCopy.ts';

describe('examples/shared shellCopy', () => {
  it('validates all shell nav keys and resolves defaults or translator overrides', () => {
    assert.equal(Object.isFrozen(SHELL_NAV_LABEL_KEY), true);
    assert.equal(Object.isFrozen(DEFAULT_SHELL_NAV_LABELS), true);
    for (const key of Object.values(SHELL_NAV_LABEL_KEY)) {
      assert.equal(isShellNavLabelKey(key), true);
      assert.ok(DEFAULT_SHELL_NAV_LABELS[key].length > 0);
      assert.equal(resolveShellNavLabel(key), DEFAULT_SHELL_NAV_LABELS[key]);
      assert.equal(resolveShellNavLabel(key, (k) => `fr:${k}`), `fr:${key}`);
    }

    assert.equal(isShellNavLabelKey('shell.unknown'), false);
  });
});
