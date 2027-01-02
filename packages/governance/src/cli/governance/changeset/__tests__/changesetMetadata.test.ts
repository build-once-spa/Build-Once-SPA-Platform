import assert from 'node:assert/strict';
import test from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { CHANGESET_PROVIDER, readInlineMetadata } from '../changesetMetadata.ts';

test('readInlineMetadata reads title, body, author, headBranch, and labels from flags', () => {
  const services = { ...createGovernanceServices(), resolveEnv: () => undefined };
  const meta = readInlineMetadata(
    {
      command: 'check-changeset',
      cwd: '/tmp',
      flags: {
        title: 'feat: test',
        body: 'Hello',
        author: 'alice',
        'head-branch': 'feat/x',
        labels: 'a,b',
      },
      services,
    },
    '/tmp',
  );
  assert.equal(CHANGESET_PROVIDER.GITHUB_PR, 'github-pr');
  assert.equal(meta.title, 'feat: test');
  assert.equal(meta.body, 'Hello');
  assert.equal(meta.author, 'alice');
  assert.equal(meta.headBranch, 'feat/x');
  assert.deepEqual(meta.labels, ['a', 'b']);
});
