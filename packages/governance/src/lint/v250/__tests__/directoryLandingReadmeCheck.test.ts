import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkDirectoryLandingReadmes } from '../directoryLandingReadmeCheck.ts';

function writeRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-landing-readme-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('directoryLandingReadmeCheck', () => {
  it('requires READMEs in curated multi-entry doc dirs while skipping assets, one-file dirs, exclusions, and reasoned exemptions', () => {
    const dir = writeRepo({
      'docs/README.md': '# Docs\n',
      'docs/post-mortems/pm-1.md': '# PM 1\n',
      'docs/post-mortems/pm-2.md': '# PM 2\n',
      'docs/assets/one.png': 'png',
      'docs/assets/two.png': 'png',
      'docs/single/only.md': '# One\n',
      'docs/generated/a.md': '# A\n',
      'docs/generated/b.md': '# B\n',
      'docs/legacy/a.md': '# A\n',
      'docs/legacy/b.md': '# B\n',
      'docs/exempt/a.md': '# A\n',
      'docs/exempt/b.md': '# B\n',
      'docs/blank-reason/a.md': '# A\n',
      'docs/blank-reason/b.md': '# B\n',
      'packages/core/package.json': '{}',
      'src/domain/__tests__/README.md': '# noise\n',
    });
    try {
      const policy = {
        ...DEFAULT_STRUCTURE_CONFIG,
        directoryLandingReadmes: {
          ...DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
          excludeDirs: [...DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.excludeDirs, 'legacy'],
          exemptions: [
            { path: 'docs/exempt', reason: 'Parent hub links every note explicitly' },
            { path: 'docs/blank-reason', reason: '   ' },
          ],
        },
      };
      const hits = checkDirectoryLandingReadmes(dir, new Set(), new Set(), new Set(), policy);
      assert.ok(hits.some((h) => h.startsWith('docs/post-mortems:')));
      assert.ok(hits.some((h) => h.startsWith('docs/blank-reason:')));
      assert.ok(hits.some((h) => h.startsWith('packages/core:')));
      assert.ok(hits.some((h) => h.includes('src/domain/__tests__/README.md')));
      assert.equal(hits.some((h) => h.includes('docs/assets')), false);
      assert.equal(hits.some((h) => h.includes('docs/single')), false);
      assert.equal(hits.some((h) => h.includes('docs/generated')), false);
      assert.equal(hits.some((h) => h.includes('docs/legacy')), false);
      assert.equal(hits.some((h) => h.includes('docs/exempt')), false);
      assert.ok(hits.every((h) => h.includes('RFC-001-DIRECTORY-LANDING-README')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('supports off, audit, and enforce modes independently for landing README findings', async () => {
    const dir = writeRepo({
      'docs/post-mortems/pm-1.md': '# PM 1\n',
      'docs/post-mortems/pm-2.md': '# PM 2\n',
    });
    try {
      const off = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          directoryLandingReadmes: { ...DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, mode: 'off' },
        },
      });
      assert.equal(off.ok, true);
      assert.equal((off.warnings ?? []).some((w) => w.includes('RFC-001-DIRECTORY-LANDING-README')), false);

      const audit = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          directoryLandingReadmes: { ...DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, mode: 'audit' },
        },
      });
      assert.equal(audit.ok, true);
      assert.equal(audit.violations.some((v) => v.includes('RFC-001-DIRECTORY-LANDING-README')), false);
      assert.ok((audit.warnings ?? []).some((w) => w.startsWith('docs/post-mortems:')));

      const enforce = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          directoryLandingReadmes: { ...DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, mode: 'enforce' },
        },
      });
      assert.equal(enforce.ok, false);
      assert.ok(enforce.violations.some((v) => v.startsWith('docs/post-mortems:')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
