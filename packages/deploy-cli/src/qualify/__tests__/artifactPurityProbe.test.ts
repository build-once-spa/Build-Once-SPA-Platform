import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { scanDistArtifactPurity } from '../artifactPurityProbe.ts';

describe('scanDistArtifactPurity', () => {
  it('passes on a clean production dist directory', async () => {
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'qualify-clean-dist-'));
    try {
      await fsp.mkdir(path.join(dir, 'assets'), { recursive: true });
      await fsp.writeFile(path.join(dir, 'index.html'), '<!doctype html><html><body></body></html>', 'utf8');
      await fsp.writeFile(path.join(dir, 'assets/app.js'), 'console.log("production");', 'utf8');

      const result = await scanDistArtifactPurity(dir);
      assert.equal(result.ok, true);
      assert.equal(result.scannedFiles, 2);
      assert.equal(result.findings.length, 0);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });

  it('flags forbidden test/mock files and mock package markers unless explicitly allowed', async () => {
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'qualify-dirty-dist-'));
    try {
      await fsp.mkdir(path.join(dir, '__mocks__'), { recursive: true });
      await fsp.writeFile(path.join(dir, '__mocks__/user.js'), 'export const user = {};', 'utf8');
      await fsp.writeFile(path.join(dir, 'mockServiceWorker.js'), '// msw', 'utf8');
      await fsp.writeFile(path.join(dir, 'bundle.js'), 'import { faker } from "@faker-js/faker"; const b = new MockMediaBackend();', 'utf8');

      const result = await scanDistArtifactPurity(dir);
      assert.equal(result.ok, false);
      assert.ok(result.findings.some((f) => f.kind === 'forbidden-file' && f.file.includes('__mocks__')));
      assert.ok(result.findings.some((f) => f.kind === 'forbidden-file' && f.file === 'mockServiceWorker.js'));
      assert.ok(result.findings.some((f) => f.kind === 'forbidden-package-marker' && f.detail.includes('@faker-js/faker')));
      assert.ok(result.findings.some((f) => f.kind === 'forbidden-package-marker' && f.detail.includes('MockMediaBackend')));

      const allowed = await scanDistArtifactPurity(dir, {
        allowMockPatterns: [
          '__mocks__',
          'mockServiceWorker.js',
          '@faker-js/faker',
          'MockMediaBackend',
        ],
      });
      assert.equal(allowed.ok, true);
      assert.equal(allowed.findings.length, 0);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });
});
