import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AGENT_ROLE_TIER,
  DATA_CLASSIFICATION,
  isAgentRoleTier,
  isDataClassification,
} from '../routerEnums.ts';

describe('routerEnums', () => {
  it('freezes AGENT_ROLE_TIER and DATA_CLASSIFICATION and validates via guards', () => {
    assert.equal(Object.isFrozen(AGENT_ROLE_TIER), true);
    assert.equal(Object.isFrozen(DATA_CLASSIFICATION), true);
    assert.equal(isAgentRoleTier('planner'), true);
    assert.equal(isAgentRoleTier('other'), false);
    assert.equal(isDataClassification('private-repo'), true);
    assert.equal(isDataClassification('public'), false);
  });
});
