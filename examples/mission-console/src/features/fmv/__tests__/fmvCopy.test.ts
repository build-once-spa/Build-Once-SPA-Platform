import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FMV_LABELS,
  FMV_LABEL_KEYS,
  isFmvLabelKey,
  resolveFmvLabel,
} from '../fmvCopy.ts';

describe('examples/mission-console fmvCopy', () => {
  it('validates all FMV copy keys and resolves defaults or translator overrides', () => {
    for (const key of FMV_LABEL_KEYS) {
      assert.equal(isFmvLabelKey(key), true);
      assert.ok(DEFAULT_FMV_LABELS[key].length > 0);
      assert.equal(resolveFmvLabel(key), DEFAULT_FMV_LABELS[key]);
      assert.equal(resolveFmvLabel(key, (k) => `jp:${k}`), `jp:${key}`);
    }

    assert.equal(isFmvLabelKey('fmv.unknown'), false);
  });
});
