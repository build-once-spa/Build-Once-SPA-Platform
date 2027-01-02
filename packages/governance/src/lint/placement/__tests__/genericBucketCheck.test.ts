import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkGenericBuckets } from '../genericBucketCheck.ts';

describe('checkGenericBuckets', () => {
  it('flags un-owned generic buckets while allowing owned skills/ packages and exemptSubdirs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-generic-buckets-'));
    try {
      fs.mkdirSync(path.join(dir, 'utils'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'utils/date.ts'), 'export const now = (): number => 0;\n');
      fs.mkdirSync(path.join(dir, 'skills/orphan'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'skills/orphan/SKILL.md'), '---\nname: orphan\n---\n');
      const ownedPkg = path.join(dir, 'packages/docs');
      fs.mkdirSync(path.join(ownedPkg, 'skills/pdf'), { recursive: true });
      fs.mkdirSync(path.join(ownedPkg, 'src/helpers'), { recursive: true });
      fs.mkdirSync(path.join(ownedPkg, 'src/shared'), { recursive: true });
      fs.writeFileSync(path.join(ownedPkg, 'package.json'), JSON.stringify({ name: '@acme/docs', agentskills: { skills: [{ name: 'pdf', path: './skills/pdf' }] } }));

      assert.equal(checkGenericBuckets(dir, { ...DEFAULT_PLACEMENT_CONFIG, mode: 'enforce' }).violations.length, 0);
      const res = checkGenericBuckets(dir, {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'enforce',
        genericBuckets: true,
        exemptSubdirs: ['shared'],
      });
      assert.deepEqual(res.violations.map((v) => v.split(':')[0]), ['packages/docs/src/helpers', 'skills', 'utils']);
      assert.equal(checkGenericBuckets(dir, {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'warn',
        genericBuckets: true,
        genericBucketNames: ['utils'],
      }).warnings.length, 1);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
