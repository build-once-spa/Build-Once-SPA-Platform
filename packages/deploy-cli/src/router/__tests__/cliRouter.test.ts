import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dispatchCliCommand } from '../cliRouter.ts';

describe('cliRouter', () => {
  it('dispatches help and returns 404 on unknown commands', async () => {
    const help = await dispatchCliCommand(['--help']);
    assert.equal(help.ok, true);
    const unknown = await dispatchCliCommand(['nonexistent-cmd']);
    assert.equal(unknown.ok, false);
    assert.equal(unknown.body.code, 404);
  });
});
