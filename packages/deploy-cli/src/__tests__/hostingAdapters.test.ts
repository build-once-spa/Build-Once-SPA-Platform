import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkBareSubpathRedirect } from '../verify/probes.ts';
import {
  FIREBASE_SPARK_QUOTAS, VERIFY_PLATFORMS, createAwsS3CloudFrontAdapter,
  createFirebaseHostingRestClient, createGcpFirebaseHostingAdapter, dispatchCliCommand,
  ensureFirebaseHostingSite, evaluateFirebaseSparkQuotas, resolveHostingProviderAdapter, stampStaticHost,
} from '../index.ts';

function readRawBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

describe('Provider-Agnostic Hosting/Preview Adapters (AWS & GCP Firebase Spark + WIF, #67)', () => {
  it('should enforce verified Firebase Spark quotas (10 GiB storage, 2 GiB single file) and plan AWS/GCP ops', () => {
    const okQuota = evaluateFirebaseSparkQuotas([{ path: '/index.html', sizeBytes: 4096 }]);
    assert.equal(okQuota.ok, true);

    const badSingle = evaluateFirebaseSparkQuotas([
      { path: '/huge.bin', sizeBytes: FIREBASE_SPARK_QUOTAS.maxSingleFileBytes + 1 },
    ]);
    assert.equal(badSingle.ok, false);
    assert.match(badSingle.violations[0] ?? '', /2 GiB/);

    const aws = createAwsS3CloudFrontAdapter();
    assert.equal(aws.planRelease({
      distDir: 'dist',
      bucketName: 'bkt',
      releaseId: 'v1',
    }).steps[0]?.command, 'aws');
    assert.match(aws.planPreviewCleanup({ prNumber: 42, bucketName: 'bkt' }).steps[0]?.args.join(' ') ?? '', /pr-42/);
    assert.match(aws.planRollback({
      targetReleaseId: 'v1',
      bucketName: 'bkt',
      distributionId: 'E123',
    }).steps[1]?.args.join(' ') ?? '', /create-invalidation/);

    const gcp = resolveHostingProviderAdapter('gcp-firebase-hosting');
    const rel = gcp.planRelease({
      distDir: 'dist',
      projectId: 'my-proj',
      siteId: 'my-site',
      releaseId: 'abc1234',
    });
    assert.equal(rel.targetUrl, 'https://my-site.web.app/');
    assert.match(rel.steps[0]?.args.join(' ') ?? '', /hosting:my-site/);

    const prev = gcp.planPreview({
      distDir: 'dist',
      projectId: 'my-proj',
      siteId: 'my-site',
      prNumber: 9,
    });
    assert.equal(prev.targetUrl, 'https://my-site--pr-9.web.app/');
    assert.match(prev.steps[0]?.args.join(' ') ?? '', /--expires 14d/);

    assert.match(gcp.planPreviewCleanup({
      projectId: 'my-proj',
      siteId: 'my-site',
      prNumber: 9,
    }).steps[0]?.args.join(' ') ?? '', /hosting:channel:delete pr-9/);
    assert.match(gcp.planRollback({
      projectId: 'my-proj',
      siteId: 'my-site',
      targetReleaseId: 'v0',
    }).steps[0]?.args.join(' ') ?? '', /hosting:clone my-site:v0 my-site:live/);
    assert.equal(VERIFY_PLATFORMS.includes('firebase-hosting'), true);
    assert.equal(createGcpFirebaseHostingAdapter().provider, 'gcp-firebase-hosting');
  });

  it('should deploy, preview-channel, rollback, and delete via Firebase Hosting REST v1beta1 dual-mode wire server', async () => {
    let authHeader = '';
    const uploadedHashes: string[] = [];
    const releases: Array<{ name: string; message?: string; version: { name: string } }> = [];
    let channelDeleted = false;

    const server = http.createServer(async (req, res) => {
      authHeader = String(req.headers.authorization ?? '');
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const raw = await readRawBody(req);
      const send = (code: number, payload?: unknown) =>
        payload === undefined
          ? res.writeHead(code).end()
          : res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));

      if (req.method === 'POST' && url.pathname === '/v1beta1/sites/demo/channels') {
        send(200, { name: 'sites/demo/channels/pr-12', url: 'https://demo--pr-12.web.app' });
      } else if (req.method === 'DELETE' && url.pathname === '/v1beta1/sites/demo/channels/pr-12') {
        channelDeleted = true;
        send(204);
      } else if (req.method === 'POST' && url.pathname === '/v1beta1/sites/demo/versions') {
        send(200, { name: 'sites/demo/versions/ver-1' });
      } else if (req.method === 'POST' && url.pathname === '/v1beta1/sites/demo/versions/ver-1:populateFiles') {
        const parsed = JSON.parse(raw.toString('utf8')) as { files: Record<string, string> };
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/upload`;
        send(200, { uploadRequiredHashes: Object.values(parsed.files), uploadUrl: base });
      } else if (req.method === 'POST' && url.pathname.startsWith('/upload/')) {
        uploadedHashes.push(url.pathname.split('/').pop() ?? '');
        send(200, { ok: true });
      } else if (req.method === 'PATCH' && url.pathname === '/v1beta1/sites/demo/versions/ver-1') {
        send(200, { name: 'sites/demo/versions/ver-1', status: 'FINALIZED' });
      } else if (req.method === 'POST' && url.pathname.endsWith('/releases')) {
        const vName = url.searchParams.get('versionName') ?? 'sites/demo/versions/ver-1';
        const body = raw.length ? (JSON.parse(raw.toString('utf8')) as { message?: string }) : {};
        const rel = {
          name: `sites/demo/releases/${releases.length + 1}`,
          ...(body.message !== undefined ? { message: body.message } : {}),
          version: { name: vName },
        };
        releases.push(rel);
        send(200, rel);
      } else if (req.method === 'GET' && url.pathname.endsWith('/releases')) {
        send(200, { releases });
      } else send(404);
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const apiBaseUrl = process.env['FIREBASE_HOSTING_LIVE_URL'] ?? `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const client = createFirebaseHostingRestClient({ apiBaseUrl, accessToken: 'wif-oauth-tok' });
      const ch = await client.upsertPreviewChannel('demo', 'pr-12');
      assert.equal(ch.url, 'https://demo--pr-12.web.app');
      assert.equal(authHeader, 'Bearer wif-oauth-tok');

      const dep = await client.deployStaticFiles('demo', [
        { path: 'index.html', content: '<html><body>ok</body></html>' },
        { path: 'version.json', content: '{"commitSha":"goodsha1"}' },
      ], { message: 'sha:goodsha1' });
      assert.equal(dep.uploadedCount, 2);
      assert.equal(uploadedHashes.length, 2);

      const rb = await client.rollbackToCommitSha('demo', 'goodsha1');
      assert.equal(rb.versionName, 'sites/demo/versions/ver-1');

      await client.deletePreviewChannel('demo', 'pr-12');
      assert.equal(channelDeleted, true);
    } finally {
      server.close();
    }
  });

  it('should list preview channels, evict oldest closed-PR channel on quota, and retry creation', async () => {
    const deleted: string[] = [];
    const evicted: string[] = [];
    const channels = new Map<string, { readonly createTime: string; readonly url: string }>([
      ['live', { createTime: '2026-01-01T00:00:00Z', url: 'https://demo.web.app' }],
      ['pr-12', { createTime: '2026-01-02T00:00:00Z', url: 'https://demo--pr-12.web.app' }],
      ['pr-11', { createTime: '2026-01-03T00:00:00Z', url: 'https://demo--pr-11.web.app' }],
      ['pr-13', { createTime: '2026-01-04T00:00:00Z', url: 'https://demo--pr-13.web.app' }],
      ['pr-10', { createTime: '2026-01-05T00:00:00Z', url: 'https://demo--pr-10.web.app' }],
    ]);

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      await readRawBody(req);
      const send = (code: number, payload?: unknown) =>
        payload === undefined
          ? res.writeHead(code).end()
          : res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));
      const entry = (id: string) => {
        const channel = channels.get(id);
        return channel
          ? [{
            name: `sites/demo/channels/${id}`,
            url: channel.url,
            createTime: channel.createTime,
          }]
          : [];
      };

      if (req.method === 'GET' && url.pathname === '/v1beta1/sites/demo/channels') {
        if (!url.searchParams.get('pageToken')) {
          send(200, { channels: ['live', 'pr-12'].flatMap(entry), nextPageToken: 'page-2' });
        } else {
          send(200, { channels: ['pr-11', 'pr-13', 'pr-10'].flatMap(entry) });
        }
      } else if (req.method === 'DELETE' && url.pathname.startsWith('/v1beta1/sites/demo/channels/')) {
        const id = url.pathname.split('/').pop() ?? '';
        deleted.push(id);
        channels.delete(id);
        send(204);
      } else if (req.method === 'POST' && url.pathname === '/v1beta1/sites/demo/channels') {
        const id = url.searchParams.get('channelId') ?? '';
        if (channels.size >= 5) {
          send(429, {
            error: {
              code: 429,
              message: "Couldn't create channel: channel quota reached.",
              status: 'RESOURCE_EXHAUSTED',
            },
          });
          return;
        }
        channels.set(id, { createTime: '2026-01-06T00:00:00Z', url: `https://demo--${id}.web.app` });
        send(200, { name: `sites/demo/channels/${id}`, url: `https://demo--${id}.web.app` });
      } else {
        send(404);
      }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const apiBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const client = createFirebaseHostingRestClient({ apiBaseUrl, accessToken: 'wif-oauth-tok' });
      const listed = await client.listPreviewChannels('demo');
      assert.deepEqual(listed.map((channel) => channel.channelId), [
        'live',
        'pr-12',
        'pr-11',
        'pr-13',
        'pr-10',
      ]);

      const ensured = await client.ensurePreviewChannel('demo', 'pr-20', FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds, {
        openPrNumbers: [12, 13],
        onEvict: (id) => evicted.push(id),
      });
      assert.equal(ensured.url, 'https://demo--pr-20.web.app');
      assert.deepEqual(ensured.evictedChannelIds, ['pr-11']);
      assert.deepEqual(evicted, ['pr-11']);
      assert.deepEqual(deleted, ['pr-11']);
      assert.equal(channels.has('live'), true);
      assert.equal(channels.has('pr-12'), true);
      assert.equal(channels.has('pr-13'), true);
      assert.equal(channels.has('pr-20'), true);
    } finally {
      server.close();
    }
  });

  it('should refuse to evict live or open-PR channels when preview quota remains exhausted', async () => {
    const deleted: string[] = [];
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      await readRawBody(req);
      const send = (code: number, payload?: unknown) =>
        payload === undefined
          ? res.writeHead(code).end()
          : res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));

      if (req.method === 'GET' && url.pathname === '/v1beta1/sites/demo/channels') {
        send(200, {
          channels: [
            {
              name: 'sites/demo/channels/live',
              url: 'https://demo.web.app',
              createTime: '2026-01-01T00:00:00Z',
            },
            {
              name: 'sites/demo/channels/pr-12',
              url: 'https://demo--pr-12.web.app',
              createTime: '2026-01-02T00:00:00Z',
            },
            {
              name: 'sites/demo/channels/pr-13',
              url: 'https://demo--pr-13.web.app',
              createTime: '2026-01-03T00:00:00Z',
            },
          ],
        });
      } else if (req.method === 'DELETE' && url.pathname.startsWith('/v1beta1/sites/demo/channels/')) {
        deleted.push(url.pathname.split('/').pop() ?? '');
        send(204);
      } else if (req.method === 'POST' && url.pathname === '/v1beta1/sites/demo/channels') {
        send(429, {
          error: { code: 429, message: 'channel quota reached', status: 'RESOURCE_EXHAUSTED' },
        });
      } else {
        send(404);
      }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const apiBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const client = createFirebaseHostingRestClient({ apiBaseUrl, accessToken: 'wif-oauth-tok' });
      await assert.rejects(
        () => client.ensurePreviewChannel('demo', 'pr-20', FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds, {
          openPrNumbers: [12, 13],
        }),
        /preview channel quota reached.*evicted 0/,
      );
      assert.deepEqual(deleted, []);
    } finally {
      server.close();
    }
  });

  it('should stamp firebase.json and dispatch provider-agnostic plan, preview-cleanup, and rollback CLI commands', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fb-stamp-'));
    try {
      await fs.writeFile(path.join(tmpDir, 'index.html'), '<html><head></head><body>Hi</body></html>', 'utf8');
      const stamped = await stampStaticHost({
        distDir: tmpDir,
        platform: 'firebase-hosting',
        basePath: '/',
      });
      assert.deepEqual(stamped.filesWritten, ['index.html', 'firebase.json']);
      const cfg = JSON.parse(await fs.readFile(path.join(tmpDir, 'firebase.json'), 'utf8')) as { hosting: { rewrites: unknown[] } };
      assert.equal(cfg.hosting.rewrites.length, 1);

      const planRes = await dispatchCliCommand([
        'plan',
        '--mode',
        'preview',
        '--dist',
        tmpDir,
        '--provider',
        'gcp-firebase-hosting',
        '--project',
        'p1',
        '--site',
        's1',
        '--pr',
        '7',
      ]);
      assert.equal(planRes.ok, true);

      const cleanRes = await dispatchCliCommand([
        'preview-cleanup',
        '--pr',
        '7',
        '--project',
        'p1',
        '--site',
        's1',
        '--dry-run',
      ]);
      assert.equal(cleanRes.ok, true);

      const rbRes = await dispatchCliCommand([
        'rollback',
        '--target-release',
        'v1',
        '--project',
        'p1',
        '--site',
        's1',
        '--dry-run',
      ]);
      assert.equal(rbRes.ok, true);

      const badProv = await dispatchCliCommand([
        'plan',
        '--mode',
        'release',
        '--dist',
        tmpDir,
        '--provider',
        'unknown',
      ]);
      assert.equal(badProv.statusCode, 400);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('should idempotently ensure Firebase Hosting sites and stamp multi-subpath firebase.json + .firebaserc', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fb-multi-'));
    try {
      await fs.writeFile(path.join(tmpDir, 'index.html'), '<html><head></head><body>Root</body></html>', 'utf8');
      await fs.mkdir(path.join(tmpDir, 'defense'), { recursive: true });
      await fs.writeFile(path.join(tmpDir, 'defense', 'index.html'), '<html><head></head><body>Defense</body></html>', 'utf8');

      const stamped = await stampStaticHost({
        distDir: tmpDir,
        platform: 'firebase-hosting',
        basePath: '/',
        siteId: 'demo-site',
        projectId: 'demo-proj',
      });
      assert.deepEqual(stamped.filesWritten, ['index.html', 'firebase.json', '.firebaserc']);

      const fbJson = JSON.parse(await fs.readFile(path.join(tmpDir, 'firebase.json'), 'utf8')) as {
        hosting: { target: string; rewrites: Array<{ source: string; destination: string }> };
      };
      assert.equal(fbJson.hosting.target, 'demo-site');
      assert.equal(fbJson.hosting.rewrites[0]?.source, '/defense/**');
      assert.equal(fbJson.hosting.rewrites[0]?.destination, '/defense/index.html');
      assert.equal(fbJson.hosting.rewrites[1]?.source, '**');

      const fbRc = JSON.parse(await fs.readFile(path.join(tmpDir, '.firebaserc'), 'utf8')) as {
        projects: { default: string };
        targets: Record<string, { hosting: Record<string, string[]> }>;
      };
      assert.equal(fbRc.projects.default, 'demo-proj');
      assert.deepEqual(fbRc.targets['demo-proj']?.hosting['demo-site'], ['demo-site']);

      const existing = await ensureFirebaseHostingSite({
        projectId: 'demo-proj',
        siteId: 'demo-site',
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ defaultUrl: 'https://demo-site.web.app' }),
        }),
      });
      assert.equal(existing.created, false);
      assert.equal(existing.defaultUrl, 'https://demo-site.web.app');

      let postCalled = false;
      const created = await ensureFirebaseHostingSite({
        projectId: 'demo-proj',
        siteId: 'new-site',
        fetchImpl: async (_url, init) => {
          if (init?.method === 'POST') {
            postCalled = true;
            return {
              ok: true,
              status: 200,
              text: async () => JSON.stringify({ defaultUrl: 'https://new-site.web.app' }),
            };
          }
          return { ok: false, status: 404, text: async () => '{}' };
        },
      });
      assert.equal(postCalled, true);
      assert.equal(created.created, true);

      await assert.rejects(
        () => ensureFirebaseHostingSite({
          projectId: 'demo-proj',
          siteId: 'taken-site',
          fetchImpl: async (_url, init) => init?.method === 'POST'
            ? { ok: false, status: 409, text: async () => 'ALREADY_EXISTS' }
            : { ok: false, status: 404, text: async () => '{}' },
        }),
        /409/,
      );

      const redirectSrv = http.createServer((_req, res) => {
        res.writeHead(301, { location: '/defense/' });
        res.end();
      });
      await new Promise<void>((resolve) => redirectSrv.listen(0, '127.0.0.1', () => resolve()));
      try {
        const port = (redirectSrv.address() as AddressInfo).port;
        const probe = await checkBareSubpathRedirect({
          origin: `http://127.0.0.1:${port}`,
          normalizedPath: '/defense/',
          requestHeaders: {},
          platform: 'firebase-hosting',
        });
        assert.equal(probe.ok, true);
      } finally {
        redirectSrv.close();
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
