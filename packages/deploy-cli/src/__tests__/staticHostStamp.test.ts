import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  dispatchCliCommand,
  injectBasePathMeta,
  normalizeStaticBasePath,
  stampStaticHost,
} from '#deploy-cli/dist';
import type { StampStaticHostResult } from '#deploy-cli/dist';

describe('stampStaticHost & build-once-spa stamp-static CLI (injectable per platform)', () => {
  it('should normalize base paths and idempotently inject or update <meta name="app-base-path">', () => {
    assert.equal(normalizeStaticBasePath(undefined), '/');
    assert.equal(normalizeStaticBasePath('my-repo/'), '/my-repo');
    assert.equal(normalizeStaticBasePath('/previews/pr-7///'), '/previews/pr-7');

    const raw = '<!doctype html><html><head><title>App</title></head><body></body></html>';
    const stamped = injectBasePathMeta(raw, 'my-repo');
    assert.ok(stamped.includes('<meta name="app-base-path" content="/my-repo" />'));

    const updated = injectBasePathMeta(stamped, '/other');
    assert.ok(updated.includes('<meta name="app-base-path" content="/other" />'));
    assert.ok(!updated.includes('/my-repo'));
  });

  it('should stamp github-pages (404.html + .nojekyll), cloudflare-pages (_redirects), s3-cloudfront, and custom adapters', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-stamp-static-'));
    try {
      const ghDir = path.join(tmpRoot, 'gh');
      await fs.mkdir(ghDir, { recursive: true });
      await fs.writeFile(path.join(ghDir, 'index.html'), '<html><head><title>GH</title></head></html>', 'utf8');

      const ghRes = await dispatchCliCommand([
        'stamp-static',
        '--dist', ghDir,
        '--platform', 'github-pages',
        '--base-path', '/shared-browser-client-components',
      ]);
      assert.equal(ghRes.ok, true);
      const ghData = ghRes.body.data as StampStaticHostResult | undefined;
      assert.deepEqual(ghData?.filesWritten, ['index.html', '404.html', '.nojekyll']);
      const gh404 = await fs.readFile(path.join(ghDir, '404.html'), 'utf8');
      assert.ok(gh404.includes('<meta name="app-base-path" content="/shared-browser-client-components" />'));

      const cfDir = path.join(tmpRoot, 'cf');
      await fs.mkdir(cfDir, { recursive: true });
      await fs.writeFile(path.join(cfDir, 'index.html'), '<html><head></head></html>', 'utf8');
      const cfRes = await stampStaticHost({
        distDir: cfDir,
        platform: 'cloudflare-pages',
        basePath: '/',
      });
      assert.deepEqual(cfRes.filesWritten, ['index.html', '_redirects']);
      assert.equal(await fs.readFile(path.join(cfDir, '_redirects'), 'utf8'), '/* /index.html 200\n');

      const s3Dir = path.join(tmpRoot, 's3');
      await fs.mkdir(s3Dir, { recursive: true });
      await fs.writeFile(path.join(s3Dir, 'index.html'), '<html><head></head></html>', 'utf8');
      const s3Res = await stampStaticHost({
        distDir: s3Dir,
        platform: 's3-cloudfront',
        basePath: '/previews/pr-12',
      });
      assert.deepEqual(s3Res.filesWritten, ['index.html']);

      const customRes = await stampStaticHost({
        distDir: s3Dir,
        basePath: '/custom',
        adapter: {
          id: 'firebase-hosting',
          async apply(ctx) {
            await fs.writeFile(path.join(ctx.distDir, 'custom-marker.txt'), ctx.basePath, 'utf8');
            return ['custom-marker.txt'];
          },
        },
      });
      assert.equal(customRes.platform, 'firebase-hosting');
      assert.deepEqual(customRes.filesWritten, ['index.html', 'custom-marker.txt']);

      const bad = await dispatchCliCommand([
        'stamp-static',
        '--dist',
        s3Dir,
        '--platform',
        'unknown-host',
      ]);
      assert.equal(bad.ok, false);
      assert.equal(bad.statusCode, 400);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
