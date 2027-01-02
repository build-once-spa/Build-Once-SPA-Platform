import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { dispatchGovernanceCli, type IssueTrackerAdapter } from '../index.ts';

describe('dispatchGovernanceCli', () => {
  it('should render CLI usage on --help and return 404 on unknown commands', async () => {
    const help = await dispatchGovernanceCli(['--help']);
    assert.equal(help.ok, true);
    assert.match(help.rawText ?? '', /build-once-gov/);

    const unknown = await dispatchGovernanceCli(['does-not-exist']);
    assert.equal(unknown.ok, false);
    assert.equal(unknown.statusCode, 404);
  });

  it('should validate PR inputs via check-pr using inline flags or body file', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-cli-pr-'));

    try {
      const bodyPath = path.join(dir, 'pr.md');
      fs.writeFileSync(
        bodyPath,
        '## Overview\nFixes #5\n## Description\nChange\n## Testing Instructions\nRun tests\n## Operational Readiness Checklist\n- [x] Done\n',
      );

      const pass = await dispatchGovernanceCli(
        [
          'check-pr',
          '--root',
          dir,
          '--title',
          'fix(ci): resolve drift',
          '--body-file',
          'pr.md',
        ],
        { cwd: dir },
      );
      assert.equal(pass.ok, true);

      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.json'),
        JSON.stringify({ changesetPolicy: { conventionalTitle: { mode: 'error' } } }),
      );
      const fail = await dispatchGovernanceCli(
        [
          'check-pr',
          '--root',
          dir,
          '--title',
          'bad title',
          '--body',
          'missing everything',
        ],
        { cwd: dir },
      );
      assert.equal(fail.ok, false);
      assert.equal(fail.statusCode, 422);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should execute sync-parent-issue and audit-ticket-drift via injected tracker adapter', async () => {
    const mockAdapter: IssueTrackerAdapter = {
      async getPullRequest() {
        throw new Error('unused');
      },
      async getIssueHierarchy(ref) {
        return {
          issue: {
            ref,
            title: 'Leaf',
            state: 'CLOSED',
            url: '',
          },
          parent: null,
        };
      },
      async updateIssueState() {
        // noop
      },
      async upsertMarkedComment() {
        // noop
      },
      async listRecentMergedPrs() {
        return [];
      },
      async listOpenIssues() {
        return [];
      },
    };

    const syncRes = await dispatchGovernanceCli(
      ['sync-parent-issue', '--repo', 'org/app', '--issue', '3'],
      { serviceOverrides: { trackerAdapter: mockAdapter } },
    );
    assert.equal(syncRes.ok, true);

    const driftRes = await dispatchGovernanceCli(
      ['audit-ticket-drift', '--repos', 'org/app', '--format', 'markdown'],
      { serviceOverrides: { trackerAdapter: mockAdapter } },
    );
    assert.equal(driftRes.ok, true);
    assert.match(driftRes.rawText ?? '', /Zero PR-to-ticket synchronization anomalies/);
  });
});
