import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkCleanNpmTarballConfig } from '../cleanTarballCheck.ts';

describe('cleanTarballCheck', () => {
  it('flags src in files, missing negative exclusions, and missing tsconfig fixture exclusions', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-tar-'));
    try {
      const pkg = path.join(dir, 'packages', 'demo');
      fs.mkdirSync(pkg, { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/demo',
        files: ['dist', 'src'],
      }));
      fs.writeFileSync(path.join(pkg, 'tsconfig.json'), JSON.stringify({
        exclude: ['src/**/__tests__'],
      }));

      const hits = checkCleanNpmTarballConfig(dir, new Set());
      assert.ok(hits.some((h) => h.includes('must omit "src"')));
      assert.ok(hits.some((h) => h.includes('!dist/**/*.map')));
      assert.ok(hits.some((h) => h.includes('__fixtures__')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
