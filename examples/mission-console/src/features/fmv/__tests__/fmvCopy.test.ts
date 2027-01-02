import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FMV_LABELS,
  FMV_LABEL_KEY,
  isFmvLabelKey,
  resolveFmvLabel,
} from '../fmvCopy.ts';

describe('examples/mission-console fmvCopy', () => {
  it('validates all FMV copy keys and resolves defaults or translator overrides', () => {
    assert.equal(Object.isFrozen(FMV_LABEL_KEY), true);
    assert.equal(Object.isFrozen(DEFAULT_FMV_LABELS), true);
    for (const key of Object.values(FMV_LABEL_KEY)) {
      assert.equal(isFmvLabelKey(key), true);
      assert.ok(DEFAULT_FMV_LABELS[key].length > 0);
      assert.equal(resolveFmvLabel(key), DEFAULT_FMV_LABELS[key]);
      assert.equal(resolveFmvLabel(key, (k) => `jp:${k}`), `jp:${key}`);
    }

    assert.equal(isFmvLabelKey('fmv.unknown'), false);
  });
});
