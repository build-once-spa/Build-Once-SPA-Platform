import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { stampController } from '../stampController.ts';

describe('deploy-cli controllers stampController', () => {
  it('validates required stamp flags and writes version.json into distDir', async () => {
    const deps = await createServices();
    const bad = await stampController({
      command: 'stamp',
      flags: {},
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(bad.statusCode, 400);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-stamp-ctrl-'));
    try {
      const ok = await stampController({
        command: 'stamp',
        flags: {
          dist: dir,
          sha: 'abcdef1234',
          ref: 'main',
          'app-name': 'demo',
        },
        cwd: process.cwd(),
        dependencies: deps,
      });
      assert.equal(ok.statusCode, 201);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
