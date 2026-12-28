import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkNoUnnecessaryJsFiles } from '../noUnnecessaryJsCheck.ts';

describe('noUnnecessaryJsCheck', () => {
  it('flags unallowlisted JS files while honoring jsFileAllowlist and ignoring dist/node_modules', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-js-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages', 'a', 'bin'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages', 'a', 'dist'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages', 'a', 'bin', 'cli.mjs'), '');
      fs.writeFileSync(path.join(dir, 'packages', 'a', 'dist', 'index.js'), '');
      fs.writeFileSync(path.join(dir, 'scripts', 'helper.js'), '');

      const hits = checkNoUnnecessaryJsFiles(dir, new Set(), new Set(), ['packages/*/bin/*.mjs']);
      assert.deepEqual(hits.length, 1);
      assert.match(hits[0] ?? '', /^scripts\/helper\.js:1:.*RFC-001-NO-UNNECESSARY-JS-FILES/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
