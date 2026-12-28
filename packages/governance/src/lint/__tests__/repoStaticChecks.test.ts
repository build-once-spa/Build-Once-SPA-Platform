import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import {
  checkDirectoryLandingReadmes,
  checkRuntimeVersionFloor,
  runRepoStaticChecks,
} from '../repoStaticChecks.ts';

describe('repoStaticChecks', () => {
  it('verifies .nvmrc alignment with package.json engines.node', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-runtime-floor-'));
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ engines: { node: '>=20.0.0' } }));
      const missingNvmrc = checkRuntimeVersionFloor(dir, new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.match(missingNvmrc[0] ?? '', /missing \.nvmrc/);

      fs.writeFileSync(path.join(dir, '.nvmrc'), '22.18.0\n');
      const mismatch = checkRuntimeVersionFloor(dir, new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.match(mismatch[0] ?? '', /must align with \.nvmrc/);

      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ engines: { node: '>=22.18.0' } }));
      assert.deepEqual(checkRuntimeVersionFloor(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);
      assert.deepEqual(runRepoStaticChecks(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('checks landing READMEs in docs/ and packages/ while rejecting __tests__/README.md', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-landing-readme-'));
    try {
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs/a.md'), '# A\n');
      fs.writeFileSync(path.join(dir, 'docs/b.md'), '# B\n');
      fs.mkdirSync(path.join(dir, 'packages/core/src/__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/core/package.json'), '{}');
      fs.writeFileSync(path.join(dir, 'packages/core/src/__tests__/README.md'), '# noise\n');

      const hits = checkDirectoryLandingReadmes(dir, new Set(), new Set(), new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.equal(hits.length, 3);
      assert.ok(hits.some((h) => h.startsWith('docs:')));
      assert.ok(hits.some((h) => h.startsWith('packages/core:')));
      assert.ok(hits.some((h) => h.includes('__tests__/README.md')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
