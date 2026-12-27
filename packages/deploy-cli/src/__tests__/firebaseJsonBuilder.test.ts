import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { writeFirebaseHostingArtifacts } from '../firebaseJsonBuilder.ts';

describe('deploy-cli firebaseJsonBuilder', () => {
  it('emits firebase.json with nested subpath rewrites and optional .firebaserc', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-fbj-'));
    try {
      await fs.mkdir(path.join(dir, 'defense'), { recursive: true });
      await fs.writeFile(path.join(dir, 'defense/index.html'), '<html></html>');

      const files = await writeFirebaseHostingArtifacts({
        distDir: dir,
        basePath: '/',
        indexFile: 'index.html',
        siteId: 'my-site',
        projectId: 'my-proj',
      });
      assert.deepEqual(files, ['firebase.json', '.firebaserc']);

      const fbJson = JSON.parse(await fs.readFile(path.join(dir, 'firebase.json'), 'utf8')) as {
        hosting: { rewrites: Array<{ source: string; destination: string }> };
      };
      assert.equal(fbJson.hosting.rewrites[0]?.source, '/defense/**');
      assert.equal(fbJson.hosting.rewrites[1]?.source, '**');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
