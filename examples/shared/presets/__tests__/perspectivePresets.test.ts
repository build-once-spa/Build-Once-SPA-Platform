import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BIO_PERSPECTIVES } from '../perspectivePresetsBio.ts';
import { CLINICAL_PERSPECTIVES, DEFENSE_PERSPECTIVES } from '../perspectivePresets.ts';
import { FINANCE_PERSPECTIVES } from '../perspectivePresetsFinance.ts';

describe('examples/shared presets contract', () => {
  it('exposes complete 6-role perspective catalogs across all showcase domains', () => {
    for (const catalog of [
      CLINICAL_PERSPECTIVES,
      DEFENSE_PERSPECTIVES,
      BIO_PERSPECTIVES,
      FINANCE_PERSPECTIVES,
    ]) {
      assert.equal(catalog.length, 6);
      assert.ok(catalog.every((item) => item.headline.length > 0 && item.bullets.length >= 3));
    }
  });
});
