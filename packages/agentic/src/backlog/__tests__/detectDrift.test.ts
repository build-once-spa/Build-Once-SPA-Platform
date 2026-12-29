import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectBacklogDrift, detectCrossRepoDuplicates, detectTitleBodyMismatches } from '../detectDrift.ts';
import type { BacklogIssueInput } from '../types/audit.ts';

describe('backlog/detectDrift', () => {
  it('detects title/body domain mismatch (2026-12-27 backfill mismatch regression)', () => {
    const items: readonly BacklogIssueInput[] = [
      {
        repo: 'org/platform',
        number: 42,
        title: 'feat(agentic): create backlog-management skill',
        body: '## Summary\nRefactor HLS adaptive bitrate player buffer heuristics and subtitle styling.',
        state: 'OPEN',
      },
      {
        repo: 'org/platform',
        number: 43,
        title: 'feat(agentic): add backlog audit script',
        body: '## Summary\nAdd an agentic backlog audit script for board membership and priority metrics.',
        state: 'OPEN',
      },
    ];

    const mismatches = detectTitleBodyMismatches(items);
    assert.equal(mismatches.length, 1);
    assert.equal(mismatches[0]?.number, 42);
    assert.match(mismatches[0]?.detail ?? '', /agentic/);
  });

  it('detects duplicate open tickets across repositories while ignoring closed or same-repo items', () => {
    const items: readonly BacklogIssueInput[] = [
      {
        repo: 'org/platform',
        number: 101,
        title: 'feat(auth): rotate OAuth refresh tokens with KMS signing',
        body: '## Summary\nRotate OAuth auth refresh tokens with KMS signing.',
        state: 'OPEN',
      },
      {
        repo: 'org/security-plane',
        number: 18,
        title: 'feat(oauth): rotate OAuth refresh tokens using KMS signing',
        body: '## Summary\nRotate OAuth refresh tokens using KMS signing.',
        state: 'OPEN',
      },
      {
        repo: 'org/web-client',
        number: 55,
        title: 'feat(auth): rotate OAuth refresh tokens with KMS signing',
        body: '## Summary\nRotate OAuth auth refresh tokens with KMS signing.',
        state: 'CLOSED',
      },
    ];

    const duplicates = detectCrossRepoDuplicates(items);
    assert.equal(duplicates.length, 1);
    assert.equal(duplicates[0]?.items.length, 2);
    assert.deepEqual(
      duplicates[0]?.items.map((i) => `${i.repo}#${i.number}`),
      ['org/platform#101', 'org/security-plane#18'],
    );

    const report = detectBacklogDrift(items);
    assert.equal(report.ok, false);
    assert.equal(report.titleBodyMismatches.length, 0);
    assert.equal(report.crossRepoDuplicates.length, 1);
  });
});
