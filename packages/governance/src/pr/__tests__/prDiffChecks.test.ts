import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ChangesetFileDiff, ChangesetFinding } from '#changeset/types.ts';
import { DEFAULT_CHANGESET_POLICY } from '#config/defaults/changesetDefaults.ts';
import { checkChangedFiles } from '../prDiffChecks.ts';

describe('checkChangedFiles diffSizeBudget exclusions', () => {
  it('excludes __tests__, __fixtures__, and examples from counted diff lines by default', () => {
    const files: ChangesetFileDiff[] = [
      { path: 'packages/governance/src/pr/prDiffChecks.ts', additions: 10, deletions: 2 },
      {
        path: 'packages/governance/src/pr/__tests__/prDiffChecks.test.ts',
        additions: 500,
        deletions: 0,
      },
      { path: 'packages/governance/src/__fixtures__/sample.json', additions: 400, deletions: 0 },
      { path: 'examples/clinical-portal/src/app.ts', additions: 600, deletions: 0 },
      { path: 'package-lock.json', additions: 1000, deletions: 500 },
    ];
    const findings: ChangesetFinding[] = [];
    const result = checkChangedFiles(files, [], DEFAULT_CHANGESET_POLICY, findings);

    assert.equal(result.countedLines, 12);
    assert.equal(findings.length, 0);
  });
});
