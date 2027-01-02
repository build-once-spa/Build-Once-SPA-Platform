import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AGENT_TOOLING_KIND,
  AGENT_TOOLING_STATUS,
  isAgentToolingStatus,
} from '../inventoryEnums.ts';

describe('inventoryEnums', () => {
  it('freezes AGENT_TOOLING_KIND and AGENT_TOOLING_STATUS and validates status', () => {
    assert.equal(Object.isFrozen(AGENT_TOOLING_KIND), true);
    assert.equal(Object.isFrozen(AGENT_TOOLING_STATUS), true);
    assert.equal(isAgentToolingStatus('active'), true);
    assert.equal(isAgentToolingStatus('deprecated'), true);
    assert.equal(isAgentToolingStatus('exempt'), true);
    assert.equal(isAgentToolingStatus('unknown'), false);
  });
});
