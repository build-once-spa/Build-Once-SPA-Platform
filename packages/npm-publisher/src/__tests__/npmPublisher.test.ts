import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildPublishPlan,
  createRegistryConfig,
  discoverPublishablePackages,
  dispatchPublishCliCommand,
  executePublishPlan,
  renderNpmrc,
  rewriteFileDepsForPublish,
  syncConsumerPackageDependencies,
  topologicalSortPackages,
} from '../index.ts';
import type { PackageManifestLike } from '../index.ts';

interface RegistryPackageVersion {
  name: string;
  version: string;
}

async function createTempMultiPackageDir() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-pub-test-'));

  const writePkg = async (folder: string, manifest: PackageManifestLike) => {
    const dir = path.join(root, folder);
    await fs.mkdir(path.join(dir, 'dist'), { recursive: true });
    await fs.writeFile(path.join(dir, 'dist', 'index.js'), 'export const ok = true;\n', 'utf8');
    await fs.writeFile(path.join(dir, 'dist', 'index.d.ts'), 'export declare const ok: boolean;\n', 'utf8');
    await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return dir;
  };

  await writePkg('umbrella', {
    name: '@openclient/umbrella',
    version: '0.2.0',
    license: 'MIT',
    main: './dist/index.js',
    types: './dist/index.d.ts',
    dependencies: { '@openclient/ui': '^0.2.0', '@openclient/core': '^0.2.0' },
  });
  await writePkg('ui', {
    name: '@openclient/ui',
    version: '0.2.0',
    license: 'MIT',
    main: './dist/index.js',
    types: './dist/index.d.ts',
    dependencies: { '@openclient/core': '^0.2.0' },
  });
  await writePkg('core', {
    name: '@openclient/core',
    version: '0.2.0',
    license: 'MIT',
    main: './dist/index.js',
    types: './dist/index.d.ts',
  });
  return root;
}

describe('@build-once-spa/npm-publisher', () => {
  it('supports injectable npm registry URLs and renders secret-free scoped .npmrc files', () => {
    const ghCfg = createRegistryConfig({
      registryUrl: 'https://npm.pkg.github.com',
      scope: 'openclient',
      authTokenEnv: 'GITHUB_PACKAGES_TOKEN',
      tag: 'next',
    });
    assert.equal(ghCfg.registryUrl, 'https://npm.pkg.github.com/');
    assert.equal(ghCfg.scope, '@openclient');
    const npmrc = renderNpmrc(ghCfg);
    assert.ok(npmrc.includes('@openclient:registry=https://npm.pkg.github.com/'));
    assert.ok(npmrc.includes('//npm.pkg.github.com/:_authToken=${GITHUB_PACKAGES_TOKEN}'));

    const envCfg = createRegistryConfig({
      env: { NPM_REGISTRY_URL: 'http://127.0.0.1:4873/custom', NPM_PUBLISH_SCOPE: '@corp' },
    });
    assert.equal(envCfg.registryUrl, 'http://127.0.0.1:4873/custom/');
    assert.equal(envCfg.scope, '@corp');
    assert.ok(renderNpmrc(envCfg).includes('//127.0.0.1:4873/custom/:_authToken=${NPM_TOKEN}'));
  });

  it('discovers multi-package trees, topologically sorts dependencies, and rejects dependency cycles', async () => {
    const dir = await createTempMultiPackageDir();
    try {
      const discovered = await discoverPublishablePackages(dir);
      const sorted = topologicalSortPackages(discovered);
      assert.deepEqual(
        sorted.map((p) => p.name),
        ['@openclient/core', '@openclient/ui', '@openclient/umbrella'],
      );

      assert.throws(
        () =>
          topologicalSortPackages([
            {
              name: 'a',
              version: '1.0.0',
              dir: '/a',
              manifestPath: '/a/package.json',
              manifest: {},
              internalDependencies: ['b'],
            },
            {
              name: 'b',
              version: '1.0.0',
              dir: '/b',
              manifestPath: '/b/package.json',
              manifest: {},
              internalDependencies: ['a'],
            },
          ]),
        /Circular dependency/,
      );
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('plans and executes idempotent publishes against a live custom HTTP npm registry', async () => {
    const publishedRegistry = new Map<string, Record<string, RegistryPackageVersion>>([
      ['@openclient/core', { '0.2.0': { name: '@openclient/core', version: '0.2.0' } }],
    ]);

    const server = http.createServer((req, res) => {
      const pkgName = decodeURIComponent((req.url || '/').slice(1));
      const versions = publishedRegistry.get(pkgName);
      if (!versions) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ name: pkgName, versions }));
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const registryUrl = `http://127.0.0.1:${address.port}/`;
    const dir = await createTempMultiPackageDir();

    try {
      const plan = await buildPublishPlan({
        packagesDir: dir,
        registryUrl,
        scope: '@openclient',
      });
      assert.equal(plan.ok, true);
      assert.equal(plan.counts.total, 3);
      assert.equal(plan.counts.skipExisting, 1);
      assert.equal(plan.counts.publish, 2);
      assert.equal(plan.entries[0]?.name, '@openclient/core');
      assert.equal(plan.entries[0]?.action, 'skip-existing');
      assert.equal(plan.entries[1]?.name, '@openclient/ui');
      assert.equal(plan.entries[1]?.action, 'publish');

      const executed: Array<{ cmd: string; args: readonly string[]; cwd: string }> = [];
      const report = await executePublishPlan(plan, {
        dryRun: false,
        runner: async (cmd, args, opts) => {
          executed.push({ cmd, args, cwd: opts.cwd });
          const pkg = JSON.parse(
            await fs.readFile(path.join(opts.cwd, 'package.json'), 'utf8'),
          ) as RegistryPackageVersion;
          publishedRegistry.set(pkg.name, { [pkg.version]: pkg });
          return {
            ok: true,
            code: 0,
            stdout: 'published',
            stderr: '',
          };
        },
      });

      assert.equal(report.ok, true);
      assert.equal(executed.length, 2);
      assert.ok(executed[0]?.args.includes(registryUrl));
      assert.deepEqual(
        report.results.map((r) => [r.name, r.status]),
        [
          ['@openclient/core', 'skipped'],
          ['@openclient/ui', 'published'],
          ['@openclient/umbrella', 'published'],
        ],
      );

      // Re-running consumer sync against the live custom registry verifies all 3 exist!
      const sync = await syncConsumerPackageDependencies({
        registryUrl,
        scope: '@openclient',
        verifyOnRegistry: true,
        packages: [
          { name: '@openclient/core', version: '0.2.0' },
          { name: '@openclient/ui', version: '0.2.0' },
          { name: '@openclient/umbrella', version: '0.2.0' },
        ],
      });
      assert.equal(sync.ok, true);
      assert.equal(sync.missingOnRegistry.length, 0);
      assert.equal(sync.dependencies['@openclient/ui'], '^0.2.0');
      assert.ok(sync.npmrc.includes(`@openclient:registry=${registryUrl}`));
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('rewrites local file: deps for publish and dispatches CLI commands cleanly', async () => {
    const rewritten = rewriteFileDepsForPublish(
      {
        name: '@openclient/ui',
        version: '0.1.0',
        dependencies: {
          '@openclient/core': 'file:../core',
          'shaka-player': '^5.3.8',
        },
      },
      { '@openclient/core': '0.1.0' },
    );
    assert.equal(rewritten.dependencies?.['@openclient/core'], '^0.1.0');
    assert.equal(rewritten.dependencies?.['shaka-player'], '^5.3.8');

    const npmrcRes = await dispatchPublishCliCommand([
      'render-npmrc',
      '--registry',
      'https://registry.internal.example/npm',
      '--scope',
      '@openclient',
    ]);
    assert.equal(npmrcRes.ok, true);
    assert.ok(npmrcRes.rawText?.includes('@openclient:registry=https://registry.internal.example/npm/'));
  });
});
