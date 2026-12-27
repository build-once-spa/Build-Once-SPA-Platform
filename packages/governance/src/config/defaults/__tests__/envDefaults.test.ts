import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readGovernanceEnv } from '../envDefaults.ts';

describe('readGovernanceEnv', () => {
  it('reads present and missing keys from process.env', () => {
    const key = 'BOSP_TEST_ENV_DEFAULTS_KEY';
    const prev = process.env[key];
    try {
      delete process.env[key];
      assert.equal(readGovernanceEnv(key), undefined);
      process.env[key] = 'enabled';
      assert.equal(readGovernanceEnv(key), 'enabled');
    } finally {
      if (prev === undefined) delete process.env[key];
      else process.env[key] = prev;
    }
  });
});
