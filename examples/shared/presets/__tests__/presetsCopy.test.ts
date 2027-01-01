import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ROLE_PERSPECTIVE_LABELS,
  ROLE_PERSPECTIVE_LABEL_KEYS,
  isRolePerspectiveLabelKey,
  resolveRolePerspectiveLabel,
} from '../presetsCopy.ts';

describe('examples/shared presetsCopy', () => {
  it('validates all role perspective keys and resolves defaults or translator overrides', () => {
    assert.equal(ROLE_PERSPECTIVE_LABEL_KEYS.length, 6);

    for (const key of ROLE_PERSPECTIVE_LABEL_KEYS) {
      assert.equal(isRolePerspectiveLabelKey(key), true);
      assert.ok(DEFAULT_ROLE_PERSPECTIVE_LABELS[key].length > 0);
      assert.equal(resolveRolePerspectiveLabel(key), DEFAULT_ROLE_PERSPECTIVE_LABELS[key]);
      assert.equal(resolveRolePerspectiveLabel(key, (k) => `es:${k}`), `es:${key}`);
    }

    assert.equal(isRolePerspectiveLabelKey('unknown-role'), false);
  });
});
