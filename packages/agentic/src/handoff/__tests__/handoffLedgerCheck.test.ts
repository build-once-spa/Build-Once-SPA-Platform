import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runHandoffCheckpoint } from '../handoffCheckpoint.ts';
import {
  checkHandoffLedger,
} from '../handoffLedgerCheck.ts';
import {
  checkHandoffRequiredSections,
  parseHandoffUpdatedHeader,
} from '../handoffLedgerValidators.ts';
import { createDefaultHandoffLedgerProbe } from '../handoffLedgerProbe.ts';
import type { HandoffLedgerProbe } from '../types/ledger.ts';

const VALID_LEDGER = [
  '# Handoff Ledger (`L4` — Volatile, Outside Git)',
  '',
  'Updated: 2026-12-31T02:00:00.000Z — Checkpoint active',
  '',
  '## Active Handoff',
  '',
  '### 1. In-flight work',
  '- Working on `/tmp/wt-feature` (`feat/demo`).',
  '',
  '### 2. Next steps',
  '- Open Ready-for-Review PR.',
  '',
  '### 3. Never-do constraints',
  '- Never merge without Zone 1 approval.',
  '',
].join('\n');

const writeFreshPdf = (pdfPath: string, mdPath: string): void => {
  fs.writeFileSync(pdfPath, '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');
  const mdStat = fs.statSync(mdPath);
  const future = new Date(mdStat.mtimeMs + 1000);
  fs.utimesSync(pdfPath, future, future);
};

describe('#650 handoffLedgerCheck', () => {
  it('parses Updated ISO-8601 header and validates required sections', () => {
    const valid = parseHandoffUpdatedHeader(VALID_LEDGER);
    assert.ok(valid);
    assert.equal(valid.iso, '2026-12-31T02:00:00.000Z');

    assert.equal(parseHandoffUpdatedHeader('# No header\n'), null);

    const invalid = parseHandoffUpdatedHeader('Updated: not-a-timestamp\n');
    assert.ok(invalid);
    assert.equal(invalid.ms, null);

    assert.equal(checkHandoffRequiredSections(VALID_LEDGER).length, 0);
    assert.ok(checkHandoffRequiredSections('# Empty\nUpdated: 2026-12-31T02:00:00.000Z\n').length >= 3);
  });

  it('flags unrecorded linked worktrees in real git repos under --strict', () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hlc-wt-'));
    const repoDir = path.join(tmpBase, 'repo');
    const wtDir = path.join(tmpBase, 'wt-unrecorded');
    try {
      fs.mkdirSync(repoDir, { recursive: true });
      execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: repoDir, stdio: 'ignore' });
      fs.writeFileSync(path.join(repoDir, 'README.md'), '# Repo\n', 'utf8');
      execFileSync('git', ['add', 'README.md'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', [
        'worktree',
        'add',
        '-b',
        'feat/unrecorded',
        wtDir,
      ], { cwd: repoDir, stdio: 'ignore' });

      const worktrees = createDefaultHandoffLedgerProbe().listWorktrees(repoDir);
      assert.equal(worktrees.length, 2);
      assert.equal(worktrees[0]?.isMain, true);
      assert.equal(worktrees[1]?.isMain, false);

      const mdPath = path.join(tmpBase, 'HANDOFF.md');
      const pdfPath = path.join(tmpBase, 'HANDOFF.pdf');
      fs.writeFileSync(mdPath, VALID_LEDGER, 'utf8');
      writeFreshPdf(pdfPath, mdPath);

      const probe: HandoffLedgerProbe = {
        discoverRepos: () => [repoDir],
        listWorktrees: () => worktrees,
        latestMutationMs: () => Date.parse('2026-12-31T02:05:00.000Z'),
      };

      const nonStrict = checkHandoffLedger({
        rootDir: tmpBase,
        maxLagMinutes: 15,
        strict: false,
        probe,
      });
      assert.equal(nonStrict.ok, true);
      assert.equal(nonStrict.unrecordedWorktrees.length, 1);
      assert.equal(nonStrict.findings[0]?.code, 'HANDOFF_UNRECORDED_WORKTREE');
      assert.equal(nonStrict.findings[0]?.severity, 'warn');

      const strictRes = checkHandoffLedger({
        rootDir: tmpBase,
        maxLagMinutes: 15,
        strict: true,
        probe,
      });
      assert.equal(strictRes.ok, false);
      assert.equal(strictRes.exitCode, 1);
      assert.equal(strictRes.findings[0]?.severity, 'error');
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  it('enforces sibling HANDOFF.pdf %PDF- header, mtime >= HANDOFF.md, and --max-lag-minutes SLA', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hlc-pdf-'));
    try {
      const mdPath = path.join(dir, 'HANDOFF.md');
      const pdfPath = path.join(dir, 'HANDOFF.pdf');
      fs.writeFileSync(mdPath, VALID_LEDGER, 'utf8');

      const probe: HandoffLedgerProbe = {
        discoverRepos: () => [],
        listWorktrees: () => [],
        latestMutationMs: () => null,
      };

      const missingPdf = checkHandoffLedger({ rootDir: dir, probe });
      assert.equal(missingPdf.ok, false);
      assert.equal(missingPdf.findings[0]?.code, 'HANDOFF_PDF_MISSING');

      fs.writeFileSync(pdfPath, 'NOT_A_PDF', 'utf8');
      const badPdf = checkHandoffLedger({ rootDir: dir, probe });
      assert.equal(badPdf.ok, false);
      assert.equal(badPdf.findings[0]?.code, 'HANDOFF_PDF_INVALID');

      fs.writeFileSync(pdfPath, '%PDF-1.4\n%%EOF\n', 'utf8');
      const mdStat = fs.statSync(mdPath);
      const staleTime = new Date(mdStat.mtimeMs - 10_000);
      fs.utimesSync(pdfPath, staleTime, staleTime);
      const stalePdf = checkHandoffLedger({ rootDir: dir, probe });
      assert.equal(stalePdf.ok, false);
      assert.equal(stalePdf.findings[0]?.code, 'HANDOFF_PDF_STALE');

      writeFreshPdf(pdfPath, mdPath);
      const lagProbe: HandoffLedgerProbe = {
        discoverRepos: () => ['/repos/app'],
        listWorktrees: () => [],
        latestMutationMs: () => Date.parse('2026-12-31T03:30:00.000Z'),
      };
      const staleLag = checkHandoffLedger({ rootDir: dir, maxLagMinutes: 30, probe: lagProbe });
      assert.equal(staleLag.ok, false);
      assert.equal(staleLag.lagMinutes, 90);
      assert.equal(staleLag.findings[0]?.code, 'HANDOFF_STALE_LAG');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('integrates with a real git repository and linked git worktree via checkpoint -> check', () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hlc-git-'));
    const repoDir = path.join(tmpBase, 'repo');
    const wtDir = path.join(tmpBase, 'wt-linked');
    try {
      fs.mkdirSync(repoDir, { recursive: true });
      execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: repoDir, stdio: 'ignore' });
      fs.writeFileSync(path.join(repoDir, 'README.md'), '# Repo\n', 'utf8');
      execFileSync('git', ['add', 'README.md'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });
      execFileSync('git', [
        'worktree',
        'add',
        '-b',
        'feat/linked',
        wtDir,
      ], { cwd: repoDir, stdio: 'ignore' });

      const checkpointRes = runHandoffCheckpoint({
        rootDir: tmpBase,
        handoffPath: path.join(tmpBase, 'HANDOFF.md'),
        repos: [repoDir],
        prs: ['owner/repo#42'],
        summary: 'Real git worktree test',
        pdfRenderer: (mdPath, pdfPath) => {
          writeFreshPdf(pdfPath, mdPath);
          return { ok: true };
        },
      });
      assert.equal(checkpointRes.ok, true);
      assert.equal(checkpointRes.worktreeCount, 2);

      const checkRes = checkHandoffLedger({
        rootDir: tmpBase,
        handoffPath: path.join(tmpBase, 'HANDOFF.md'),
        repos: [repoDir],
        strict: true,
        maxLagMinutes: 15,
      });
      assert.equal(checkRes.ok, true);
      assert.equal(checkRes.exitCode, 0);
      assert.equal(checkRes.unrecordedWorktrees.length, 0);
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });
});
