import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateMcpToolAccess,
  filterMcpToolsForTaskClass,
  resolveToolFloorProfile,
} from '../toolFloorPolicy.ts';

describe('agentic toolFloor toolFloorPolicy', () => {
  it('blocks Zone 1 mutations, enforces kill switch, and filters tools by capability', () => {
    const profile = resolveToolFloorProfile('code-and-unit-test', {
      'code-and-unit-test': { deniedToolGlobs: ['*dangerous*'] },
    });
    assert.deepEqual(profile.deniedToolGlobs, ['*dangerous*']);

    assert.equal(
      evaluateMcpToolAccess({ name: 'merge_pr', capability: 'zone-1-canonical-mutation' }, 'cloud-iam-or-ci').allowed,
      false,
    );
    assert.equal(
      evaluateMcpToolAccess({ name: 'gh_pr_create', capability: 'zone-2-pr-and-ticket' }, 'cloud-iam-or-ci', { killSwitchActive: true }).reason,
      'KILL_SWITCH_ACTIVE',
    );

    const filtered = filterMcpToolsForTaskClass(
      [
        { name: 'read_file', capability: 'file-read' },
        { name: 'push_main', zone1Canonical: true },
      ],
      'read-only-audit',
      { killSwitchActive: false },
    );
    assert.deepEqual(filtered.exposedTools.map((t) => t.name), ['read_file']);
    assert.deepEqual(filtered.blockedTools.map((t) => t.name), ['push_main']);
  });
});
