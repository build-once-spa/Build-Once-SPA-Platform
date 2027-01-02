import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ROLE_PERSPECTIVE_LABELS,
  ROLE_PERSPECTIVE_LABEL_KEY,
  isRolePerspectiveLabelKey,
  resolveRolePerspectiveLabel,
} from '../presetsCopy.ts';

describe('examples/shared presetsCopy', () => {
  it('validates all role perspective keys and resolves defaults or translator overrides', () => {
    assert.equal(Object.isFrozen(ROLE_PERSPECTIVE_LABEL_KEY), true);
    assert.equal(Object.isFrozen(DEFAULT_ROLE_PERSPECTIVE_LABELS), true);
    const keys = Object.values(ROLE_PERSPECTIVE_LABEL_KEY);
    assert.equal(keys.length, 6);

    for (const key of keys) {
      assert.equal(isRolePerspectiveLabelKey(key), true);
      assert.ok(DEFAULT_ROLE_PERSPECTIVE_LABELS[key].length > 0);
      assert.equal(resolveRolePerspectiveLabel(key), DEFAULT_ROLE_PERSPECTIVE_LABELS[key]);
      assert.equal(resolveRolePerspectiveLabel(key, (k) => `es:${k}`), `es:${key}`);
    }

    assert.equal(isRolePerspectiveLabelKey('unknown-role'), false);
  });
});
