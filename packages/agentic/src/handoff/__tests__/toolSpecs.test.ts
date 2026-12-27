import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HANDOFF_TOOL_ALIASES,
  HANDOFF_TOOL_SPECS,
  isHandoffToolAlias,
} from '../toolSpecs.ts';

describe('agentic handoff toolSpecs', () => {
  it('validates canonical tool aliases and maps every alias to a target descriptor', () => {
    assert.equal(HANDOFF_TOOL_ALIASES.length, 9);
    for (const alias of HANDOFF_TOOL_ALIASES) {
      assert.equal(isHandoffToolAlias(alias), true);
      assert.ok(HANDOFF_TOOL_SPECS[alias].adapterFile.length > 0);
    }
    assert.equal(isHandoffToolAlias('unknown-tool'), false);
  });
});
