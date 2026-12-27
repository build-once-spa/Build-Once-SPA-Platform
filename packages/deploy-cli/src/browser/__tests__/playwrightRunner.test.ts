import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runWithPlaywright } from '../playwrightRunner.ts';

describe('deploy-cli playwrightRunner', () => {
  it('returns undefined gracefully when optional playwright packages are absent', async () => {
    const result = await runWithPlaywright({
      targetUrl: 'https://spa.example.com/',
      timeoutMs: 1000,
      settleMs: 0,
    });
    assert.equal(result === undefined || result.engine === 'playwright', true);
  });
});
