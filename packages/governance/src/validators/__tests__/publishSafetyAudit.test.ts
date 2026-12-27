import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runPublishSafetyAudit } from '../publishSafetyAudit.ts';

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
});
