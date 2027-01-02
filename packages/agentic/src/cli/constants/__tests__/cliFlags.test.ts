import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AGENTIC_CLI_FLAGS } from '../cliFlags.ts';

describe('AGENTIC_CLI_FLAGS', () => {
  it('is frozen with unique non-empty CLI flag names', () => {
    assert.equal(Object.isFrozen(AGENTIC_CLI_FLAGS), true);
    const values = Object.values(AGENTIC_CLI_FLAGS);
    assert.ok(values.length > 0);
    assert.equal(new Set(values).size, values.length);
  });
});
