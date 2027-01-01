import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  FORBIDDEN_OUTREACH_FILENAMES,
  FORBIDDEN_PROMO_CONTENT_PATTERNS,
  runPublishSafetyAudit,
} from '../publishSafetyAudit.ts';

describe('validators/publishSafetyAudit', () => {
  it('passes clean directories and skips .env.example and allowlisted files', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-safety-clean-'));
    try {
      fs.writeFileSync(path.join(dir, '.env.example'), 'PORT=8080\n');
      fs.writeFileSync(path.join(dir, 'index.ts'), 'export const hello = "world";\n');

      const report = runPublishSafetyAudit({ rootDir: dir, strict: true });
      assert.equal(report.ok, true);
      assert.equal(report.filesScanned, 2);
      assert.equal(report.findings.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects forbidden files, secret tokens, workstation paths, and forbidden terms', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-safety-dirty-'));
    try {
      fs.writeFileSync(path.join(dir, '.env'), 'SECRET=1\n');
      const fakeTok = ['gh', 'p_', 'A1b2C3d4E5f6G7h8I9j0K1l2'].join('');
      const fakeHome = ['/Us', 'ers/alice/work/secret'].join('');
      fs.writeFileSync(path.join(dir, 'leak.ts'), `const t = "${fakeTok}";\nconst p = "${fakeHome}";\nconst b = "acme-legacy";\n`);

      const report = runPublishSafetyAudit({
        rootDir: dir,
        strict: true,
        forbiddenTerms: ['acme-legacy'],
      });

      assert.equal(report.ok, false);
      assert.equal(report.errorCount, 4);
      const cats = new Set(report.findings.map((f) => f.category));
      assert.ok(cats.has('forbidden-file'));
      assert.ok(cats.has('secret-pattern'));
      assert.ok(cats.has('workstation-path'));
      assert.ok(cats.has('forbidden-term'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('throws on nonexistent root directory', () => {
    assert.throws(() => runPublishSafetyAudit({ rootDir: '/nonexistent-safety-dir-xyz' }), /does not exist/);
  });

  it('exports frozen outreach filenames and promo content patterns', () => {
    assert.equal(Object.isFrozen(FORBIDDEN_OUTREACH_FILENAMES), true);
    assert.equal(Object.isFrozen(FORBIDDEN_PROMO_CONTENT_PATTERNS), true);
    assert.ok(FORBIDDEN_OUTREACH_FILENAMES.includes('OUTREACH.md'));
    assert.ok(FORBIDDEN_OUTREACH_FILENAMES.includes('SHOW_HN.md'));
    assert.ok(FORBIDDEN_PROMO_CONTENT_PATTERNS.includes('Show HN'));
    assert.ok(FORBIDDEN_PROMO_CONTENT_PATTERNS.includes('Cold DM'));
  });

  it('detects forbidden outreach filenames case-insensitively and promo content patterns', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-safety-outreach-'));
    try {
      fs.mkdirSync(path.join(dir, 'docs'));
      fs.writeFileSync(path.join(dir, 'docs', 'outreach.md'), '# Notes\n');
      fs.writeFileSync(path.join(dir, 'pitch.md'), '# Pitch\n');
      fs.writeFileSync(path.join(dir, 'SHOW_HN.MD'), '# Draft\n');
      fs.writeFileSync(path.join(dir, 'marketing.md'), '# Marketing\n');
      fs.writeFileSync(path.join(dir, 'promo.md'), '# Promo\n');
      fs.writeFileSync(path.join(dir, 'OUTREACH.PDF'), 'pdf-bytes');
      fs.writeFileSync(
        path.join(dir, 'notes.md'),
        [
          'Draft Show HN post',
          'Share in Video-Dev Slack',
          'Attach outreach kit',
          'See OUTREACH.md',
          'Score OSS Pickup Potential',
          'Highlight Instant Hirability',
          'Label track:instant-hirability',
          'Send Cold DM',
          'Practice interview pitch',
        ].join('\n'),
      );

      const report = runPublishSafetyAudit({ rootDir: dir, strict: true });
      assert.equal(report.ok, false);
      const fileFindings = report.findings.filter((f) => f.category === 'forbidden-file');
      const termFindings = report.findings.filter((f) => f.category === 'forbidden-term');
      assert.equal(fileFindings.length, 6);
      assert.equal(termFindings.length, 9);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('respects allowlistFiles, skipDirs, publish-safety-allow, and rfc-allow overrides for outreach/promo guards', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-safety-allow-'));
    try {
      fs.mkdirSync(path.join(dir, 'ignored-dir'));
      fs.writeFileSync(path.join(dir, 'ignored-dir', 'OUTREACH.md'), 'Cold DM\n');
      fs.writeFileSync(path.join(dir, 'PITCH.md'), 'Show HN\n');
      fs.writeFileSync(
        path.join(dir, 'safe.md'),
        [
          'Mention Show HN with // publish-safety-allow',
          'Mention Cold DM with <!-- rfc-allow -->',
          'Normal clean documentation line.',
        ].join('\n'),
      );

      const report = runPublishSafetyAudit({
        rootDir: dir,
        strict: true,
        allowlistFiles: ['PITCH.md'],
        skipDirs: ['ignored-dir'],
      });

      assert.equal(report.ok, true);
      assert.equal(report.findings.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
