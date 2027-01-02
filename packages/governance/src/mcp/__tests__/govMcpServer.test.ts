import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleGovMcpMessage } from '../govMcpServer.ts';

describe('handleGovMcpMessage', () => {
  const dispatch = async (argv: readonly string[]) => ({
    statusCode: 200,
    ok: true,
    rawText: `dispatched:${argv.join(' ')}`,
    body: { code: 200, type: 'OK', message: 'ok' },
  });

  it('handles initialize, ping, notifications, and unknown methods', async () => {
    const notif = await handleGovMcpMessage(
      { method: 'notifications/initialized' },
      { taskClass: 'read-only-audit', cwd: '/repo', dispatch },
    );
    assert.equal(notif, null);

    const initRes = await handleGovMcpMessage(
      { id: 1, method: 'initialize' },
      { taskClass: 'read-only-audit', cwd: '/repo', dispatch },
    );
    assert.equal(initRes?.id, 1);
    assert.ok(initRes?.result);

    const pingRes = await handleGovMcpMessage(
      { id: 2, method: 'ping' },
      { taskClass: 'read-only-audit', cwd: '/repo', dispatch },
    );
    assert.deepEqual(pingRes?.result, {});

    const missing = await handleGovMcpMessage(
      { id: 3, method: 'unknown/op' },
      { taskClass: 'read-only-audit', cwd: '/repo', dispatch },
    );
    assert.equal(missing?.error?.code, -32601);
  });

  it('enforces taskClass tool permissions and AGENTIC_KILL_SWITCH on ticket_delivery', async () => {
    const denied = await handleGovMcpMessage(
      {
        id: 4,
        method: 'tools/call',
        params: { name: 'ticket_delivery', arguments: { event: 'pr-merged', repo: 'a/b' } },
      },
      { taskClass: 'code-and-unit-test', cwd: '/repo', dispatch },
    );
    assert.equal(denied?.error?.code, -32003);

    const halted = await handleGovMcpMessage(
      {
        id: 5,
        method: 'tools/call',
        params: { name: 'ticket_delivery', arguments: { event: 'pr-merged', repo: 'a/b' } },
      },
      {
        taskClass: 'release-or-incident',
        cwd: '/repo',
        dispatch,
        resolveEnv: () => '1',
      },
    );
    assert.equal(halted?.error?.code, -32009);

    const dryAllowed = await handleGovMcpMessage(
      {
        id: 6,
        method: 'tools/call',
        params: {
          name: 'ticket_delivery', arguments: {
            event: 'pr-merged',
            repo: 'a/b',
            dryRun: true,
          }
        },
      },
      {
        taskClass: 'release-or-incident',
        cwd: '/repo',
        dispatch,
        resolveEnv: () => '1',
      },
    );
    assert.equal(dryAllowed?.error, undefined);
  });
});
