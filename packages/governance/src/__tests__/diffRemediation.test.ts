import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY, evaluateChangeset } from '../index.ts';

const VALID_BODY = `## Overview
Adds split-PR diff remediation test fixture.

Closes #279

## Description
Test body.

## Testing Instructions
Run unit tests.

## Operational Readiness Checklist
- [x] **Rollback / Revert Path:** revert cleanly
- [x] **Compatibility & SemVer:** additive
- [x] **Monitoring & Post-Merge Verification:** CI green
- [x] **Deterministic Gates & Safety:** passed
`;

describe('diff-ceiling split-PR remediation (#279)', () => {
  it('should omit remediation when diff lines stay within warnLines budget', () => {
    const report = evaluateChangeset({
      rootDir: os.tmpdir(),
      title: 'feat(governance): small atomic slice',
      body: VALID_BODY,
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 120,
        deletions: 10,
      }],
    });

    assert.equal(report.ok, true);
    assert.equal(report.remediation, undefined);
  });

  it('should emit ordered split-PR options, anti-compaction warning, and splitPlan on DIFF_SIZE_MAX and DIFF_SIZE_WARN', () => {
    const maxReport = evaluateChangeset(
      {
        title: 'feat(governance): oversized change',
        body: VALID_BODY,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 1050,
          deletions: 0,
        }],
      },
      { ...DEFAULT_PR_POLICY, diffSizeBudget: { ...DEFAULT_PR_POLICY.diffSizeBudget, mode: 'error' } },
    );

    assert.equal(maxReport.ok, false);
    assert.equal(maxReport.remediation?.triggerCode, 'DIFF_SIZE_MAX');
    assert.deepEqual(
      maxReport.remediation?.options.map((o) => o.id),
      ['split-subtasks-stacked-prs', 'lossless-module-decomposition', 'human-only-exemption-label'],
    );
    assert.match(maxReport.remediation?.antiCompactionWarning ?? '', /Do not merge unrelated test files/i);
    assert.ok(maxReport.remediation?.splitPlan.subtickets.includes('Closes #<sub>'));

    const maxFinding = maxReport.findings.find((f) => f.code === 'DIFF_SIZE_MAX');
    assert.match(maxFinding?.message ?? '', /1\) Split into subtasks\/subtickets/);
    assert.match(maxFinding?.message ?? '', /2\) Lossless file\/module decomposition/);
    assert.match(maxFinding?.message ?? '', /3\) Human-only exemption label/);

    const warnReport = evaluateChangeset({
      rootDir: os.tmpdir(),
      title: 'feat(governance): warn-band change',
      body: VALID_BODY,
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 450,
        deletions: 0,
      }],
    });

    assert.equal(warnReport.ok, true);
    assert.equal(warnReport.remediation?.triggerCode, 'DIFF_SIZE_WARN');

    const exemptReport = evaluateChangeset({
      rootDir: os.tmpdir(),
      title: 'feat(governance): exempt oversized change',
      body: VALID_BODY,
      labels: ['chore:large-diff-approved'],
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 1050,
        deletions: 0,
      }],
    });

    assert.equal(exemptReport.ok, true);
    assert.equal(exemptReport.remediation?.triggerCode, 'DIFF_SIZE_WARN');
    assert.match(exemptReport.findings[0]?.message ?? '', /Remediation order:/);
  });
});
