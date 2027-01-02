import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findUnrecordedWorktrees, parseHandoffUpdatedHeader } from '../handoffLedgerValidators.ts';

describe('#650 handoffLedgerValidators', () => {
  it('parses valid ISO headers and matches unrecorded worktrees by path or branch', () => {
    const parsed = parseHandoffUpdatedHeader('Updated: 2026-12-31T02:00:00Z — Summary\n');
    assert.ok(parsed);
    assert.equal(parsed.iso, '2026-12-31T02:00:00.000Z');

    const unrecorded = findUnrecordedWorktrees('Working on feat/alpha', [
      {
        repoDir: '/r',
        repoName: 'r',
        path: '/r',
        headSha: 'abc',
        branch: 'main',
        isBare: false,
        isMain: true,
      },
      {
        repoDir: '/r',
        repoName: 'r',
        path: '/tmp/wt-a',
        headSha: 'def',
        branch: 'feat/alpha',
        isBare: false,
        isMain: false,
      },
      {
        repoDir: '/r',
        repoName: 'r',
        path: '/tmp/wt-b',
        headSha: 'ghi',
        branch: 'feat/beta',
        isBare: false,
        isMain: false,
      },
    ]);
    assert.equal(unrecorded.length, 1);
    assert.equal(unrecorded[0]?.branch, 'feat/beta');
  });
});
