import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_GOVERNANCE_CONFIG,
  checkRepoQualityContract,
  createGitHubChangesetAdapter,
  createGitLabChangesetAdapter,
  createLocalGitChangesetAdapter,
  dispatchGovernanceCli,
  evaluateChangeset,
  extractClosingTicketRefs,
  mergeGovernanceConfig,
  renderChangesetPreviewComment,
} from '../index.ts';

const VALID_BODY = `## Overview
Implements provider-agnostic port.

Closes PROJ-123

## Description
- Adds Changeset adapter.

## Testing Instructions
**Deployed Ephemeral Preview URL:** https://portal-preview--mr-42.example.dev/

### Happy Paths
1. Open the deployed preview URL and verify multi-region routing renders.

### Sad Paths / Edge Cases
1. Hard-refresh an unknown route and verify fallback handling.

## Operational Readiness Checklist
- [x] Rollback: revert changeset cleanly
- [x] Backward compatibility: additive change with 0.2.0 sunset aliases
- [x] Monitoring: post-merge CI smoke check green
- [x] Safety: deterministic gates and publish safety verified
`;

describe('Provider-agnostic Changeset port (#79)', () => {
  it('should extract GitHub, GitLab subgroup/MR, and Jira/Linear ticket refs and respect allowCrossRepo', () => {
    const body = 'Closes #12, fixes owner/repo#34, resolves group/sub/repo#56, closes !78, fixes group/sub/repo!90, and resolves PROJ-123.';
    const all = extractClosingTicketRefs(body);
    assert.deepEqual(all, [
      '#12',
      'owner/repo#34',
      'group/sub/repo#56',
      '!78',
      'group/sub/repo!90',
      'PROJ-123',
    ]);

    const localOnly = extractClosingTicketRefs(body, undefined, false);
    assert.deepEqual(localOnly, ['#12', '!78', 'PROJ-123']);
  });

  it('should evaluate a GitLab MR via dual-mode HTTP wire server (GITLAB_LIVE_URL override)', async () => {
    let seenPath = '';
    const server = http.createServer((req, res) => {
      seenPath = req.url ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          title: 'feat(portal): support multi-region routing',
          description: VALID_BODY,
          web_url: 'https://gitlab.example/acme/platform/web/-/merge_requests/42',
          source_branch: 'feat/multi-region',
          target_branch: 'main',
          labels: ['backend'],
          author: { username: 'bradley' },
          changes: [
            {
              new_path: 'src/router.ts',
              old_path: 'src/router.ts',
              diff: '@@ -1,2 +1,4 @@\n+export const region = "us-east";\n+export const ok = true;\n-export const old = false;\n',
            },
          ],
        }),
      );
    });

    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => resolve()); });
    const { port } = server.address() as AddressInfo;
    const apiBaseUrl = process.env['GITLAB_LIVE_URL'] ?? `http://127.0.0.1:${port}/api/v4`;

    try {
      const adapter = createGitLabChangesetAdapter({
        apiBaseUrl,
        token: 'glpat-test',
        tokenHeader: 'PRIVATE-TOKEN',
      });
      const cs = await adapter.getChangeset({
        provider: 'gitlab-mr',
        projectPath: 'acme/platform/web',
        iid: 42,
      });
      assert.equal(cs.provider, 'gitlab-mr');
      assert.equal(cs.changedFiles?.[0]?.additions, 2);
      assert.equal(cs.changedFiles?.[0]?.deletions, 1);
      assert.match(seenPath, /projects\/acme%2Fplatform%2Fweb\/merge_requests\/42\/changes/);

      const cliRes = await dispatchGovernanceCli([
        'check-changeset',
        '--provider', 'gitlab-mr',
        '--project', 'acme/platform/web',
        '--mr', '42',
        '--gitlab-url', apiBaseUrl,
        '--token', 'glpat-test',
      ]);
      assert.equal(cliRes.ok, true);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => { server.close(() => resolve()); });
    }
  });

  it('should fetch GitHub PR metadata and files via createGitHubChangesetAdapter wire server', async () => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if ((req.url ?? '').includes('/files')) {
        res.end(JSON.stringify([{
          filename: 'src/app.ts',
          additions: 10,
          deletions: 2,
          patch: '+const x = 1;',
        }]));
        return;
      }
      res.end(
        JSON.stringify({
          title: 'feat(core): add changeset adapter',
          body: VALID_BODY,
          html_url: 'https://github.com/acme/web/pull/7',
          user: { login: 'bradley' },
          head: { ref: 'feat/cs' },
          base: { ref: 'main' },
          labels: [{ name: 'core' }],
        }),
      );
    });

    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => resolve()); });
    const { port } = server.address() as AddressInfo;

    try {
      const adapter = createGitHubChangesetAdapter({ apiBaseUrl: `http://127.0.0.1:${port}`, token: 'ghs_test' });
      const cs = await adapter.getChangeset({
        provider: 'github-pr',
        owner: 'acme',
        repo: 'web',
        number: 7,
      });
      const report = evaluateChangeset(cs);
      assert.equal(report.ok, true);
      assert.equal(report.countedDiffLines, 12);
      assert.deepEqual(report.detectedTicketRefs, ['PROJ-123']);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => { server.close(() => resolve()); });
    }
  });

  it('should evaluate local git diff, discover GitLab MR templates, merge changesetPolicy, and render neutral preview comment', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-cs-local-'));
    try {
      execFileSync('git', ['init'], { cwd: dir });
      execFileSync('git', ['config', 'user.email', 'dev@example.com'], { cwd: dir });
      execFileSync('git', ['config', 'user.name', 'Dev'], { cwd: dir });
      fs.writeFileSync(path.join(dir, 'index.ts'), 'export const a = 1;\n');
      execFileSync('git', ['add', '.'], { cwd: dir });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: dir });

      fs.writeFileSync(path.join(dir, 'index.ts'), 'export const a = 2;\nexport const b = 3;\n');
      execFileSync('git', ['add', '.'], { cwd: dir });
      execFileSync('git', ['commit', '-m', 'feat: update'], { cwd: dir });

      const localAdapter = createLocalGitChangesetAdapter({
        cwd: dir,
        title: 'feat: local update',
        body: VALID_BODY,
      });
      const cs = await localAdapter.getChangeset({
        provider: 'local-git',
        baseRef: 'HEAD~1',
        headRef: 'HEAD',
      });
      assert.equal(cs.changedFiles?.[0]?.path, 'index.ts');
      assert.equal(evaluateChangeset(cs).ok, true);

      fs.mkdirSync(path.join(dir, '.gitlab', 'merge_request_templates'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, '.gitlab', 'merge_request_templates', 'Default.md'),
        '## Linked Issue / Ticket\n## Overview\n## Description\n## Reviewer Roles\n## Testing Instructions\n## PR Checklist\n## Operational Readiness Checklist\n',
      );
      const qc = await checkRepoQualityContract(dir);
      assert.equal(qc.ok, true);
      assert.match(qc.templatePath, /merge_request_templates\/Default\.md$/);

      const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { changesetPolicy: { diffSizeBudget: { warnLines: 300 } } });
      assert.equal(merged.changesetPolicy.diffSizeBudget.warnLines, 300);
      assert.equal(merged.prPolicy.diffSizeBudget.warnLines, 300);

      const comment = renderChangesetPreviewComment({
        previewUrl: 'https://preview.example/1/',
        manifestUrl: 'https://preview.example/1/version.json',
        commitSha: 'abcdef123456',
      });
      assert.match(comment, /configured storage lifecycle policy/);
      assert.ok(!comment.includes('S3 lifecycle rule'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
