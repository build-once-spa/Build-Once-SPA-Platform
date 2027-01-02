import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { resolveStaticHostAdapter } from '../staticHostAdapters.ts';

describe('deploy-cli staticHostAdapters', () => {
  it('resolves built-in adapters and emits platform routing files', async () => {
    assert.equal(resolveStaticHostAdapter('unknown'), undefined);
    const gh = resolveStaticHostAdapter('github-pages');
    const cf = resolveStaticHostAdapter('cloudflare-pages');
    const s3 = resolveStaticHostAdapter('s3-cloudfront');
    assert.ok(gh && cf && s3);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-sha-'));
    try {
      const ghFiles = await gh.apply({
        distDir: dir,
        basePath: '/app',
        stampedHtml: '<html></html>',
        indexFile: 'index.html',
      });
      assert.deepEqual(ghFiles, ['404.html', '.nojekyll']);
      const cfFiles = await cf.apply({
        distDir: dir,
        basePath: '/app',
        stampedHtml: '<html></html>',
        indexFile: 'index.html',
      });
      assert.deepEqual(cfFiles, ['_redirects']);
      assert.deepEqual(await s3.apply({
        distDir: dir,
        basePath: '/',
        stampedHtml: '',
        indexFile: 'index.html',
      }), []);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
