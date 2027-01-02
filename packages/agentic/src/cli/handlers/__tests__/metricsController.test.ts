import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('agentic cli metricsController', () => {
  it('delegates build-once-agentic metrics capture and diff to governance metrics', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ag-mc-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'ag-mc-demo', type: 'module' }));
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), 'export const ok = () => true;\n');

      const cap = await dispatchAgenticCli([
        'metrics',
        'capture',
        '--root',
        dir,
        '--json',
        'snap.json',
      ], { cwd: dir });
      assert.equal(cap.ok, true);
      assert.equal(fs.existsSync(path.join(dir, 'snap.json')), true);

      const diff = await dispatchAgenticCli([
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
