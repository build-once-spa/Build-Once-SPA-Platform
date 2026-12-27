import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { isFloatingGitRef, loadRfcManifest } from '../rfcManifestLoader.ts';

describe('rfcManifestLoader', () => {
  it('detects floating git refs and rejects hard-fail gates using main without opt-in', async () => {
    assert.equal(isFloatingGitRef('MAIN'), true);
    assert.equal(isFloatingGitRef('v2.48'), false);

    await assert.rejects(
      () => loadRfcManifest({ rootDir: '.', rfcRef: 'main' }),
      /Refusing floating RFC ref/,
    );
  });

  it('loads local manifest files, remote manifests, and falls back or throws on remote error', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-manifest-load-'));
    try {
      const localPath = path.join(dir, 'manifest.json');
      fs.writeFileSync(localPath, JSON.stringify({ version: 'v9.0', rules: [] }));

      const local = await loadRfcManifest({ rootDir: dir, rfcSource: 'manifest.json' });
      assert.equal(local.sourceMode, 'local');
      assert.equal(local.manifest.version, 'v9.0');

      const remote = await loadRfcManifest({
        rootDir: dir,
        rfcRef: 'v2.48',
        fetchImpl: async () => new Response(JSON.stringify({ version: 'v2.48', rules: [] }), { status: 200 }),
      });
      assert.equal(remote.sourceMode, 'remote');

      const fallback = await loadRfcManifest({
        rootDir: dir,
        rfcRef: 'v2.48',
        fetchImpl: async () => new Response('down', { status: 503 }),
      });
      assert.equal(fallback.sourceMode, 'fallback');

      await assert.rejects(
        () => loadRfcManifest({
          rootDir: dir,
          rfcRef: 'v2.48',
          strictRemote: true,
          fetchImpl: async () => new Response('down', { status: 503 }),
        }),
        /Strict remote RFC manifest fetch failed/,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
