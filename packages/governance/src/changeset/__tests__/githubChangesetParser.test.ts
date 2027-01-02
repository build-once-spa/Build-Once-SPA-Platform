import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseGitHubFiles, parseGitHubPr } from '../githubChangesetParser.ts';

describe('githubChangesetParser', () => {
  it('normalizes valid GitHub PR payloads and ignores malformed fields', () => {
    assert.deepEqual(parseGitHubPr(null), {});
    assert.deepEqual(parseGitHubPr(['bad']), {});

    const parsed = parseGitHubPr({
      title: 'fix: parser',
      body: 123,
      html_url: 'https://github.com/a/b/pull/1',
      user: { login: 'bob' },
      head: { ref: 'feat/1' },
      base: 'invalid',
      labels: [{ name: 'bug' }, { name: 99 }, 'skip'],
    });

    assert.equal(parsed.title, 'fix: parser');
    assert.equal(parsed.body, null);
    assert.equal(parsed.user?.login, 'bob');
    assert.equal(parsed.head?.ref, 'feat/1');
    assert.equal(parsed.base, undefined);
    assert.deepEqual(parsed.labels, [{ name: 'bug' }, {}]);
  });

  it('normalizes GitHub PR file lists and filters non-record items', () => {
    assert.deepEqual(parseGitHubFiles('not-an-array'), []);
    const files = parseGitHubFiles([
      null,
      'skip',
      {
        filename: 'src/x.ts',
        additions: 3,
        deletions: 'bad',
        patch: '@@',
      },
    ]);
    assert.deepEqual(files, [{ filename: 'src/x.ts', additions: 3, patch: '@@' }]);
  });
});
