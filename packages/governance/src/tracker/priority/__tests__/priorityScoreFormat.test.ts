import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatPriorityScoreMarkdown } from '../priorityScoreFormat.ts';

describe('formatPriorityScoreMarkdown', () => {
  it('formats Priority Score summary, unresolved drift, and rank advisories', () => {
    const md = formatPriorityScoreMarkdown({
      ok: false,
      dryRun: true,
      boardsScanned: 1,
      itemsScanned: 2,
      issuesScanned: 2,
      fieldsCreated: 0,
      fieldsRenamed: 0,
      valuesUpdated: 0,
      valuesCleared: 0,
      changesDetected: 1,
      changesApplied: 0,
      itemsMissingMetadata: 1,
      missingMetadataSamples: [],
      rankAdvisories: [{
        repo: 'acme/web',
        issueNumber: 5,
        score: 4.5,
        recommendedRank: 1,
        currentRank: 3,
      }],
      drift: [{
        kind: 'score-value',
        projectId: 'PVT_1',
        repo: 'acme/web',
        issueNumber: 5,
        expected: '4.5',
        actual: 'missing',
      }],
    });

    assert.match(md, /Priority Score Reconcile \(dry-run\)/);
    assert.match(md, /### Unresolved Drift/);
    assert.match(md, /### Default-Order Rank Advisories/);
  });
});
