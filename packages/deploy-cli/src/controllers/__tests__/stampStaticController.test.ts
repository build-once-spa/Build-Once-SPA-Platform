import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { stampStaticController } from '../stampStaticController.ts';

describe('deploy-cli controllers stampStaticController', () => {
  it('requires --dist and delegates static host stamping', async () => {
    const deps = await createServices();
    const bad = await stampStaticController({
      command: 'stamp-static',
      flags: {},
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(bad.statusCode, 400);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-ssc-'));
    try {
      await fs.writeFile(path.join(dir, 'index.html'), '<html><head></head></html>');
      const ok = await stampStaticController({
        command: 'stamp-static',
        flags: { dist: dir, platform: 'github-pages', 'base-path': '/app' },
        cwd: process.cwd(),
        dependencies: deps,
      });
      assert.equal(ok.statusCode, 200);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
