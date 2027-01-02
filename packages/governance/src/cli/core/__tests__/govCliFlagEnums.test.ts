import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GOV_CLI_FLAG } from '../govCliFlagEnums.ts';

describe('cli/core/govCliFlagEnums', () => {
  it('freezes GOV_CLI_FLAG with unique non-empty flag names', () => {
    assert.equal(Object.isFrozen(GOV_CLI_FLAG), true);
    const values = Object.values(GOV_CLI_FLAG);
    assert.equal(new Set(values).size, values.length);
    for (const flag of values) {
      assert.equal(typeof flag, 'string');
      assert.ok(flag.length > 0);
    }
  });
});
