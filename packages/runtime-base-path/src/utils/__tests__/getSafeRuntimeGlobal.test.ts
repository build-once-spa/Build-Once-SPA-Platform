import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getSafeRuntimeGlobal } from '../getSafeRuntimeGlobal.ts';

describe('runtime-base-path getSafeRuntimeGlobal', () => {
  it('returns explicit global when supplied and falls back to globalThis otherwise', () => {
    const custom = { __BUILD_ONCE_BASE_PATH__: '/tenant/a' };
    assert.equal(getSafeRuntimeGlobal(custom), custom);
    assert.equal(getSafeRuntimeGlobal(), globalThis);
  });
});
