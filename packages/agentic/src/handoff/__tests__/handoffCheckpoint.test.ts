import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runHandoffCheckpoint, updateHandoffMarkdown } from '../handoffCheckpoint.ts';
import type { HandoffLedgerProbe, WorktreeEntry } from '../types/ledger.ts';

const SAMPLE_WORKTREES: readonly WorktreeEntry[] = [
  {
    repoDir: '/repos/platform',
    repoName: 'platform',
    path: '/repos/platform',
    headSha: '1234567890abcdef',
    branch: 'main',
    isBare: false,
    isMain: true,
  },
  {
    repoDir: '/repos/platform',
    repoName: 'platform',
    path: '/tmp/wt-bosp-650-handoff',
    headSha: 'abcdef1234567890',
    branch: 'feat/650-agentic-handoff-check-checkpoint',
    isBare: false,
    isMain: false,
  },
];

describe('#650 handoffCheckpoint', () => {
  it('scaffolds a new ledger and idempotently updates existing ledger without clobbering prose', () => {
    const initial = updateHandoffMarkdown(null, {
      updatedAt: '2026-12-31T02:00:00.000Z',
      worktrees: SAMPLE_WORKTREES,
      prs: ['Build-Once-SPA-Platform#650'],
      summary: 'Initial checkpoint',
    });
    assert.match(initial, /^Updated: 2026-12-31T02:00:00\.000Z — Initial checkpoint$/m);
    assert.match(initial, /<!-- handoff-checkpoint:start -->/);
    assert.match(initial, /feat\/650-agentic-handoff-check-checkpoint/);

    const withProse = `${initial}\n## Custom Notes\nKeep this intact.\n`;
    const updated = updateHandoffMarkdown(withProse, {
      updatedAt: '2026-12-31T02:30:00.000Z',
      worktrees: SAMPLE_WORKTREES,
      prs: ['Build-Once-SPA-Platform#650', 'engineering-rfcs#195'],
    });
    assert.match(updated, /^Updated: 2026-12-31T02:30:00\.000Z — Initial checkpoint$/m);
    assert.match(updated, /Keep this intact\./);
    assert.equal(updated.split('<!-- handoff-checkpoint:start -->').length, 2);
    assert.match(updated, /engineering-rfcs#195/);
  });

  it('supports dry-run, --no-pdf, pdfRenderer success, and pdfRenderer failure', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hcp-'));
    try {
      const probe: HandoffLedgerProbe = {
        discoverRepos: () => ['/repos/platform'],
        listWorktrees: () => SAMPLE_WORKTREES,
        latestMutationMs: () => Date.parse('2026-12-31T02:00:00.000Z'),
      };

      const dry = runHandoffCheckpoint({
        rootDir: dir,
        dryRun: true,
        now: new Date('2026-12-31T02:10:00.000Z'),
        probe,
      });
      assert.equal(dry.ok, true);
      assert.equal(dry.dryRun, true);
      assert.equal(fs.existsSync(path.join(dir, 'HANDOFF.md')), false);

      const noPdf = runHandoffCheckpoint({
        rootDir: dir,
        noPdf: true,
        now: new Date('2026-12-31T02:15:00.000Z'),
        probe,
      });
      assert.equal(noPdf.ok, true);
      assert.equal(noPdf.pdfGenerated, false);
      assert.equal(fs.existsSync(path.join(dir, 'HANDOFF.md')), true);

      const failedPdf = runHandoffCheckpoint({
        rootDir: dir,
        now: new Date('2026-12-31T02:20:00.000Z'),
        probe,
        pdfRenderer: () => ({ ok: false, error: 'Chrome missing' }),
      });
      assert.equal(failedPdf.ok, false);
      assert.equal(failedPdf.error, 'Chrome missing');

      const okPdf = runHandoffCheckpoint({
        rootDir: dir,
        now: new Date('2026-12-31T02:25:00.000Z'),
        probe,
        pdfRenderer: (_mdPath, pdfPath) => {
          fs.writeFileSync(pdfPath, '%PDF-1.4\n%%EOF\n', 'utf8');
          return { ok: true };
        },
      });
      assert.equal(okPdf.ok, true);
      assert.equal(okPdf.pdfGenerated, true);
      assert.equal(fs.existsSync(path.join(dir, 'HANDOFF.pdf')), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
