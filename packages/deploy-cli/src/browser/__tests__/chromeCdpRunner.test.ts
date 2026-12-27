import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { findSystemChromeExecutable, runWithSystemChromeCdp } from '../chromeCdpRunner.ts';

describe('deploy-cli chromeCdpRunner', () => {
  it('resolves CHROME_PATH when executable exists on disk and exposes runWithSystemChromeCdp', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-chrome-'));
    const orig = process.env['CHROME_PATH'];
    try {
      const fakeBin = path.join(dir, 'chrome');
      fs.writeFileSync(fakeBin, '');
      process.env['CHROME_PATH'] = fakeBin;
      assert.equal(findSystemChromeExecutable(), fakeBin);
      assert.equal(typeof runWithSystemChromeCdp, 'function');
    } finally {
      if (orig === undefined) delete process.env['CHROME_PATH'];
      else process.env['CHROME_PATH'] = orig;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
