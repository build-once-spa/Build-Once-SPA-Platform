import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('benchmarkController CLI', () => {
  it('validates required flags and rejects unknown subcommands or external local-only URLs', async () => {
    const missingUrl = await dispatchAgenticCli(['benchmark', 'parity']);
    assert.equal(missingUrl.statusCode, 400);
    assert.equal(missingUrl.body.type, 'USAGE_ERROR');

    const badSub = await dispatchAgenticCli(['benchmark', 'unknown']);
    assert.equal(badSub.statusCode, 400);

    const egressBlocked = await dispatchAgenticCli([
      'benchmark',
      'parity',
      '--base-url',
      'https://api.openai.com',
      '--egress-policy',
      'local-only',
      '--json',
    ]);
    assert.equal(egressBlocked.statusCode, 400);
    assert.match(egressBlocked.body.message, /EGRESS_POLICY_VIOLATION/);
  });
});
