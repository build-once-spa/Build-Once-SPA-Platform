import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_PORTAL_LABELS,
  PORTAL_LABEL_KEYS,
  isPortalLabelKey,
  resolvePortalLabel,
} from '../portalCopy.ts';

describe('examples/clinical-portal portalCopy', () => {
  it('validates all portal copy keys and resolves defaults or translator overrides', () => {
    for (const key of PORTAL_LABEL_KEYS) {
      assert.equal(isPortalLabelKey(key), true);
      assert.ok(DEFAULT_PORTAL_LABELS[key].length > 0);
      assert.equal(resolvePortalLabel(key), DEFAULT_PORTAL_LABELS[key]);
      assert.equal(resolvePortalLabel(key, (k) => `pt:${k}`), `pt:${key}`);
    }

    assert.equal(isPortalLabelKey('portal.unknown'), false);
  });
});
