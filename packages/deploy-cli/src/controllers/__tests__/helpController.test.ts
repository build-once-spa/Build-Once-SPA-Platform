import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { helpController } from '../helpController.ts';

describe('deploy-cli controllers helpController', () => {
  it('returns 200 envelope with CLI usage text', async () => {
    const res = await helpController();
    assert.equal(res.statusCode, 200);
    assert.equal(res.ok, true);
    assert.match(res.rawText ?? '', /build-once-spa/);
  });
});
