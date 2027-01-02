import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONFIG_JSON_ERROR, CURRENCY_TOKEN } from '../atomicTokens.ts';
import { POLICY_VERDICT } from '../policyVerdicts.ts';

describe('agentic constants', () => {
  it('freezes POLICY_VERDICT with canonical verdict tokens', () => {
    assert.equal(Object.isFrozen(POLICY_VERDICT), true);
    assert.deepEqual(POLICY_VERDICT, {
      ALLOW: 'allow',
      DENY: 'deny',
      BLOCK: 'block',
    });
  });

  it('freezes CONFIG_JSON_ERROR and CURRENCY_TOKEN with canonical atomic tokens', () => {
    assert.equal(Object.isFrozen(CONFIG_JSON_ERROR), true);
    assert.equal(CONFIG_JSON_ERROR.INVALID_JSON, 'invalid-json');
    assert.equal(Object.isFrozen(CURRENCY_TOKEN), true);
    assert.equal(CURRENCY_TOKEN.USD, 'usd');
  });
});
