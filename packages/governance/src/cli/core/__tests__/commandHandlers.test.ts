import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildGovernanceCommandHandlers } from '../commandHandlers.ts';
import { createGovernanceServices } from '../router.ts';

describe('buildGovernanceCommandHandlers', () => {
  it('registers all canonical CLI subcommands and handles help/--help', async () => {
    const handlers = buildGovernanceCommandHandlers(async () => ({
      statusCode: 200,
      ok: true,
      body: { code: 200, type: 'OK', message: 'ok' },
    }));

    for (const cmd of [
      'help',
      '--help',
      'lint',
      'check-bundles',
      'check-deps',
      'rfc-score',
      'check-changeset',
      'impact',
      'ticket-delivery',
      'context',
      'mcp',
    ]) {
      assert.equal(typeof handlers[cmd], 'function', `Missing handler for ${cmd}`);
    }

    const helpRes = await handlers['help']?.({
      command: 'help',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(helpRes?.ok, true);
    assert.match(helpRes?.rawText ?? '', /build-once-gov <command>/);
  });
});
