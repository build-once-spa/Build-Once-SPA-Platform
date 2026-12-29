import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AGY_VALID_TOOLS, CLAUDE_VALID_TOOLS, COPILOT_VALID_TOOL_ALIASES } from '../toolConstants.ts';

describe('subagents/toolConstants (#138)', () => {
  it('exposes validated tool sets and omits Agent from Claude depth-1 tools', () => {
    assert.equal(AGY_VALID_TOOLS.has('read_file'), true);
    assert.equal(COPILOT_VALID_TOOL_ALIASES.has('read'), true);
    assert.equal(CLAUDE_VALID_TOOLS.has('Read'), true);
    assert.equal(CLAUDE_VALID_TOOLS.has('Agent'), false);
  });
});
