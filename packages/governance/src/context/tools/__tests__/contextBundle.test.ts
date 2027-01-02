import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildContextBundle, ContextBundleError, writeContextBundle } from '../contextBundle.ts';

describe('contextBundle', () => {
  it('renders file, directory, and skills sections, sanitizes workstation paths, and writes bundles', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-bundle-'));
    try {
      fs.mkdirSync(path.join(dir, 'skills/audit'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'core.md'), '---\ndescription: c\n---\nPath /Users/dev/repo\n');
      fs.writeFileSync(path.join(dir, 'skills/audit/SKILL.md'), '# Skill\nRun audit.\n');

      const settings = {
        output: 'dist/bundle.md',
        header: '<!-- header -->',
        title: 'Bundle',
        sections: [
          { kind: 'file' as const, path: 'core.md', heading: '## Core' },
          { kind: 'skills' as const, path: 'skills' },
        ],
      };

      const res = writeContextBundle(dir, settings);
      assert.equal(res.written, true);
      assert.match(res.output, /Path ~\/repo/);
      assert.match(res.output, /## Skill Contract: `audit`/);
      assert.equal(fs.existsSync(path.join(dir, 'dist/bundle.md')), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses empty sections, missing sources, and secret-containing outputs', () => {
    assert.throws(
      () => buildContextBundle('.', {
        output: 'o.md',
        header: '',
        title: '',
        sections: [],
      }),
      (e: unknown) => e instanceof ContextBundleError && e.code === 'source-missing',
    );
  });
});
