import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isZone1ToolName, resolveHarnessToolsForTaskClass, validateExplicitSubagentTools } from '../toolMapping.ts';

describe('subagents/toolMapping (#138)', () => {
  it('maps RFC-007 tool floors per harness and rejects Zone 1 or floor-denied tools', () => {
    assert.equal(isZone1ToolName('gh_merge_pr'), true);
    assert.equal(isZone1ToolName('read_file'), false);

    assert.equal(validateExplicitSubagentTools(['read_file', 'grep_search'], 'read-only-audit').ok, true);
    assert.equal(validateExplicitSubagentTools(['npm_publish_package'], 'code-and-unit-test').code, 'ZONE_1_TOOL_FORBIDDEN');
    assert.equal(validateExplicitSubagentTools(['write_file'], 'read-only-audit').code, 'TOOL_DENIED_BY_FLOOR');
    assert.equal(validateExplicitSubagentTools([], 'read-only-audit').code, 'EMPTY_TOOL_RESOLUTION');

    assert.ok(resolveHarnessToolsForTaskClass('opencode', 'read-only-audit').includes('task:deny'));
    assert.equal(resolveHarnessToolsForTaskClass('claude', 'code-and-unit-test').includes('Agent'), false);
    assert.ok(resolveHarnessToolsForTaskClass('copilot', 'code-and-unit-test').includes('execute'));
  });
});
