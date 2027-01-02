import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('governance cli metricsController', () => {
  it('dispatches build-once-gov metrics capture and diff', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-gov-mc-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'gov-mc-demo', type: 'module' }));
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), 'export const ok = () => true;\n');

      const cap = await dispatchGovernanceCli([
        'metrics',
        'capture',
        '--root',
        dir,
        '--json',
        'snap.json',
      ], { cwd: dir });
      assert.equal(cap.ok, true);
      assert.equal(fs.existsSync(path.join(dir, 'snap.json')), true);

      const diff = await dispatchGovernanceCli([
        'metrics',
        'diff',
        '--before',
        'snap.json',
        '--after',
        'snap.json',
        '--json',
      ], { cwd: dir });
      assert.equal(diff.ok, true);
      assert.equal(diff.rawText, undefined);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
