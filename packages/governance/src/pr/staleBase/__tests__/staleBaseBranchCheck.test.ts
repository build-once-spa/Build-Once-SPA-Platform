import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CHANGESET_POLICY } from '#config/defaults/changesetDefaults.ts';
import { evaluateChangeset } from '#pr/prGate.ts';
import {
  STALE_BASE_DEFAULT_REFS,
  STALE_BASE_FINDING_CODE,
  STALE_BASE_MODE,
  isStaleBaseMode,
} from '#config/defaults/staleBaseDefaults.ts';
import {
  DEFAULT_STALE_BASE_BRANCH_POLICY,
  evaluateStaleBaseBranch,
  probeLocalBaseFreshness,
} from '../staleBaseBranchCheck.ts';

describe('STALE_BASE_BRANCH freshness gate', () => {
  it('passes for a fresh branch within commit and age thresholds with no conflicts', () => {
    const finding = evaluateStaleBaseBranch({
      baseRef: 'origin/main',
      headRef: 'feat/fresh',
      commitsBehind: 3,
      mergeBaseAgeHours: 4,
      hasConflict: false,
    });
    assert.equal(finding, null);

    const report = evaluateChangeset(
      {
        title: 'feat(gov): fresh branch check',
        body: '## Overview\nOk\n\n## Description\nOk\n\n## Testing Instructions\nOk\n\n## Operational Readiness Checklist\n- [x] Verified\n\nCloses #669',
        baseFreshness: {
          baseRef: 'origin/main',
          commitsBehind: 2,
          mergeBaseAgeHours: 1,
          hasConflict: false,
        },
      },
      DEFAULT_CHANGESET_POLICY,
    );
    assert.equal(report.ok, true);
    assert.equal(report.findings.some((f) => f.code === 'STALE_BASE_BRANCH'), false);
  });

  it('fails closed with an actionable rebase prompt when branch is stale by commits or age', () => {
    const finding = evaluateStaleBaseBranch({
      baseRef: 'origin/main',
      commitsBehind: 24,
      mergeBaseAgeHours: 96,
      hasConflict: false,
    });
    assert.ok(finding);
    assert.equal(finding.code, 'STALE_BASE_BRANCH');
    assert.equal(finding.severity, 'error');
    assert.match(finding.message, /24 commits behind origin\/main/);
    assert.match(finding.message, /96h old/);
    assert.match(finding.message, /git rebase origin\/main/);
  });

  it('fails closed when merge conflicts are detected against base ref', () => {
    const finding = evaluateStaleBaseBranch({
      baseRef: 'origin/main',
      commitsBehind: 1,
      mergeBaseAgeHours: 2,
      hasConflict: true,
      conflictingFiles: ['packages/governance/src/index.ts'],
    });
    assert.ok(finding);
    assert.equal(finding.code, 'STALE_BASE_BRANCH');
    assert.equal(finding.severity, 'error');
    assert.match(finding.message, /merge conflicts detected against origin\/main/);
    assert.match(finding.message, /packages\/governance\/src\/index\.ts/);
  });

  it('respects configurable thresholds and disabled mode', () => {
    const custom = {
      ...DEFAULT_STALE_BASE_BRANCH_POLICY,
      maxCommitsBehind: 50,
      maxMergeBaseAgeHours: 120,
    };
    assert.equal(
      evaluateStaleBaseBranch({
        baseRef: 'origin/main',
        commitsBehind: 30,
        mergeBaseAgeHours: 100,
      }, custom),
      null,
    );
    assert.equal(
      evaluateStaleBaseBranch(
        { baseRef: 'origin/main', commitsBehind: 99, hasConflict: true },
        { ...DEFAULT_STALE_BASE_BRANCH_POLICY, enabled: false },
      ),
      null,
    );
  });

  it('probes local git history and detects conflicting merge-tree output', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    const twoHoursAgoSec = String(Math.floor(now.getTime() / 1000) - 7200);
    const metrics = probeLocalBaseFreshness({
      cwd: '/tmp',
      baseRef: 'origin/main',
      headRef: 'HEAD',
      now,
      runGit: (args) => {
        if (args[0] === 'rev-list') return '18\n';
        if (args[0] === 'merge-base') return 'abc123\n';
        if (args[0] === 'show') return `${twoHoursAgoSec}\n`;
        if (args[0] === 'merge-tree') {
          const err = new Error('conflict') as Error & { stdout?: string };
          err.stdout = 'CONFLICT (content): Merge conflict in src/app.ts\n';
          throw err;
        }
        return '';
      },
    });
    assert.equal(metrics.commitsBehind, 18);
    assert.equal(metrics.mergeBaseAgeHours, 2);
    assert.equal(metrics.hasConflict, true);
    assert.deepEqual(metrics.conflictingFiles, ['src/app.ts']);
  });

  it('freezes closed-world enums/defaults and validates StaleBaseMode at runtime', () => {
    assert.equal(Object.isFrozen(STALE_BASE_MODE), true);
    assert.equal(Object.isFrozen(STALE_BASE_DEFAULT_REFS), true);
    assert.equal(Object.isFrozen(DEFAULT_STALE_BASE_BRANCH_POLICY), true);
    assert.equal(STALE_BASE_FINDING_CODE, 'STALE_BASE_BRANCH');
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.WARN), true);
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.ERROR), true);
    assert.equal(isStaleBaseMode('off'), false);
    assert.equal(isStaleBaseMode(null), false);
    assert.equal(isStaleBaseMode(42), false);
  });
});
