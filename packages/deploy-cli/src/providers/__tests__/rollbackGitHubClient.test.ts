import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildRevertPrBody,
  extractVerifiedSha,
  failOrPermission,
  getNumField,
  getObjField,
  getStrField,
  ghRequest,
} from '../rollbackGitHubClient.ts';

describe('deploy-cli providers rollbackGitHubClient', () => {
  it('extracts verified SHAs excluding failedSha and formats revert PR bodies and errors', async () => {
    assert.equal(extractVerifiedSha('Verified commit `aaaa1111` then `bbbb2222`', 'aaaa1111'), 'bbbb2222');
    assert.equal(getStrField({ a: 'hi' }, 'a'), 'hi');
    assert.equal(getNumField({ n: 5 }, 'n'), 5);
    assert.equal(getObjField(null, 'x'), undefined);

    assert.equal(failOrPermission(403, 'open PR').skippedPermission, true);
    assert.match(failOrPermission(404, 'create branch x').reason ?? '', /contents: write/);
    assert.match(buildRevertPrBody('abc1234', 'smoke failed', ['#10', '11']), /#10, #11/);

    const res = await ghRequest(
      async () => ({ ok: true, status: 200, text: async () => '{"ok":true}' }),
      'https://api.github.com/test',
      'POST',
      'tok',
      { hello: 'world' },
    );
    assert.equal(res.ok, true);
  });
});
