import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCdpSession } from '../cdpSession.ts';

describe('deploy-cli cdpSession', () => {
  it('exports createCdpSession and rejects cleanly on unreachable WebSocket URLs', async () => {
    assert.equal(typeof createCdpSession, 'function');
    await assert.rejects(() => createCdpSession('ws://127.0.0.1:1/bad', 200), /CDP WebSocket/);
  });
});
