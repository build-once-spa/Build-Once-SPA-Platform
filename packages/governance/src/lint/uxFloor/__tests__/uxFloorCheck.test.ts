import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkUxFloorStatic } from '../uxFloorCheck.ts';

const withTempDir = (run: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-uxfloor-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkUxFloorStatic', () => {
  it('flags base html/body font-size below 16px and icon-only buttons missing aria-label', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'src', 'app.css'),
        'body { font-size: 14px; color: #111; }\n.caption { font-size: 12px; }\n',
      );
      fs.writeFileSync(
        path.join(dir, 'src', 'shell.ts'),
        [
          'export const render = () => `',
          '  <button class="close-btn"><svg viewBox="0 0 16 16"></svg></button>',
          '  <button aria-label="Close dialog"><svg viewBox="0 0 16 16"></svg></button>',
          '  <button>Save Changes</button>',
          '`;',
        ].join('\n'),
      );

      const res = checkUxFloorStatic(dir, { mode: 'enforce', minBaseFontSizePx: 16 });
      assert.equal(res.violations.length, 2);
      assert.match(res.violations[0] ?? '', /base html\/body font-size "14px"/);
      assert.match(res.violations[1] ?? '', /icon-only <button> is missing aria-label/);
    });
  });

  it('passes when base font-size >= 16px and icon-only buttons provide aria-label', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'base.css'), 'html, body { font-size: 1rem; }\n');
      fs.writeFileSync(
        path.join(dir, 'src', 'index.html'),
        '<button aria-label="Menu"><span>☰</span></button><button>Continue</button>',
      );

      const res = checkUxFloorStatic(dir, { mode: 'enforce', minBaseFontSizePx: 16 });
      assert.deepEqual(res.violations, []);
    });
  });
});
