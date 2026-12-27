import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLINICAL_PORTAL_STYLES } from '../portalStyles.ts';

describe('examples/clinical-portal shared/styles portalStyles', () => {
  it('composes clinical base styles with shared display, dogfood, and light-theme styles', () => {
    assert.ok(CLINICAL_PORTAL_STYLES.includes('--bg: #090a0f'));
    assert.ok(CLINICAL_PORTAL_STYLES.includes('.topbar'));
    assert.ok(CLINICAL_PORTAL_STYLES.includes(':root[data-theme="light"]'));
  });
});
