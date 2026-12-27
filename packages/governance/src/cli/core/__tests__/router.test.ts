import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices, dispatchGovernanceCli, parseGovernanceFlags } from '../router.ts';

describe('router', () => {
  it('parses CLI flags and dispatches known and unknown commands with injected services', async () => {
    assert.deepEqual(parseGovernanceFlags(['--root', '/tmp', '--compact', '--empty']), {
      root: '/tmp',
      compact: true,
      empty: true,
    });

    const help = await dispatchGovernanceCli(['--help']);
    assert.equal(help.ok, true);

    const unknown = await dispatchGovernanceCli(['nonexistent-cmd']);
    assert.equal(unknown.ok, false);
    assert.equal(unknown.statusCode, 404);

    const custom = createGovernanceServices({ resolveEnv: () => 'custom' });
    assert.equal(custom.resolveEnv('ANY'), 'custom');
  });
});
