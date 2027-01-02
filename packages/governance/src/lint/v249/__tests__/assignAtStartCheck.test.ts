import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  auditUnstartedAutoAssignedIssues,
  checkAssignAtStartTemplates,
  type AssignedIssueRecord,
} from '../assignAtStartCheck.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'assign-at-start-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('checkAssignAtStartTemplates (RFC-001-ASSIGN-AT-WORK-START)', () => {
  it('passes when templates omit assignees or keep assignees empty/commented', () => {
    withTempDir((dir) => {
      assert.deepEqual(checkAssignAtStartTemplates(dir), []);

      const tplDir = path.join(dir, '.github', 'ISSUE_TEMPLATE');
      fs.mkdirSync(tplDir, { recursive: true });
      fs.writeFileSync(path.join(tplDir, 'bug.yml'), 'name: Bug\nassignees: []\n# assignees: bot\n');
      fs.writeFileSync(path.join(tplDir, 'feature.md'), '---\nname: Feature\nassignees:\n---\nBody text assignees: ignored\n');
      fs.writeFileSync(path.join(tplDir, 'config.yml'), 'blank_issues_enabled: false\n');

      assert.deepEqual(checkAssignAtStartTemplates(dir), []);
    });
  });

  it('flags hardcoded assignees in yml, yaml, md frontmatter, and config.yml', () => {
    withTempDir((dir) => {
      const tplDir = path.join(dir, '.github', 'ISSUE_TEMPLATE');
      fs.mkdirSync(tplDir, { recursive: true });
      fs.writeFileSync(path.join(tplDir, 'bug.yml'), 'name: Bug\nassignees: alice\n');
      fs.writeFileSync(path.join(tplDir, 'task.yaml'), 'name: Task\nassignees:\n  - bob\n');
      fs.writeFileSync(path.join(tplDir, 'feature.md'), '---\nname: Feature\nassignees: carol\n---\n');
      fs.writeFileSync(path.join(tplDir, 'config.yml'), 'assignees: [dave]\n');

      const hits = checkAssignAtStartTemplates(dir);
      assert.equal(hits.length, 4);
      assert.ok(hits.every((h) => h.endsWith('(RFC-001-ASSIGN-AT-WORK-START)')));
    });
  });
});

describe('auditUnstartedAutoAssignedIssues (RFC-001-ASSIGN-AT-WORK-START)', () => {
  it('separates active in-flight issues from unstarted backlog candidates', () => {
    const records: readonly AssignedIssueRecord[] = [
      {
        number: 1,
        title: 'In progress work',
        assignees: ['alice'],
        labels: ['delivery:in-progress'],
        state: 'open',
      },
      {
        number: 2,
        title: 'Pending prod',
        assignees: ['alice'],
        labels: ['delivery:merged-pending-prod'],
        state: 'open',
      },
      {
        number: 3,
        title: 'Open PR',
        assignees: ['bob'],
        labels: ['enhancement'],
        hasOpenPr: true,
        state: 'open',
      },
      {
        number: 4,
        title: 'Backlog item',
        assignees: ['alice'],
        labels: ['priority:P1'],
        state: 'open',
      },
      {
        number: 5,
        title: 'Unassigned backlog',
        assignees: [],
        labels: ['priority:P2'],
        state: 'open',
      },
      {
        number: 6,
        title: 'Closed item',
        assignees: ['alice'],
        labels: [],
        state: 'closed',
      },
    ];

    const report = auditUnstartedAutoAssignedIssues(records);
    assert.equal(report.ok, false);
    assert.equal(report.totalAssigned, 4);
    assert.deepEqual(report.active.map((i) => i.number), [1, 2, 3]);
    assert.deepEqual(report.unstartedCandidates.map((i) => i.number), [4]);
    assert.equal(report.findings.length, 1);
    assert.match(report.findings[0] ?? '', /#4:.*\(RFC-001-ASSIGN-AT-WORK-START\)$/);
  });
});
