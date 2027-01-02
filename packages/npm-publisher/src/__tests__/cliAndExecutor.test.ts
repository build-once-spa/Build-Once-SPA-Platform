import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildPublishPlan,
  checkPackageVersionExists,
  createRegistryConfig,
  defaultCommandRunner,
  dispatchPublishCliCommand,
  executePublishPlan,
  normalizeRegistryUrl,
  renderNpmrc,
  syncConsumerPackageDependencies,
  validatePackageForPublish,
} from '../index.ts';
import type {
  FetchLike,
  PackageManifestLike,
  PublishPlan,
  PublishReport,
} from '../index.ts';

async function createSampleWorkspace({ valid = true } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-pub-cli-'));

  const writePkg = async (
    folder: string,
    manifest: PackageManifestLike,
    createDist = true,
  ) => {
    const dir = path.join(root, folder);
    await fs.mkdir(dir, { recursive: true });
    if (createDist) {
      await fs.mkdir(path.join(dir, 'dist'), { recursive: true });
      await fs.writeFile(path.join(dir, 'dist', 'index.js'), 'export const v = 1;\n', 'utf8');
      await fs.writeFile(path.join(dir, 'dist', 'index.d.ts'), 'export declare const v: number;\n', 'utf8');
    }
    await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return dir;
  };

  await writePkg('core', {
    name: '@openclient/core',
    version: '1.0.0',
    license: 'MIT',
    main: './dist/index.js',
    types: './dist/index.d.ts',
  });

  if (valid) {
    await writePkg('ui', {
      name: '@openclient/ui',
      version: '1.0.0',
      license: 'MIT',
      main: './dist/index.js',
      types: './dist/index.d.ts',
      dependencies: { '@openclient/core': '^1.0.0' },
    });
  } else {
    await writePkg(
      'broken',
      {
        name: '@openclient/broken',
        version: 'not-semver',
        main: './dist/missing.js',
        types: './dist/missing.d.ts',
      },
      false,
    );
  }

  return root;
}

describe('npm-publisher CLI routing and publish executor', () => {
  describe('dispatchPublishCliCommand', () => {
    it('should return 200 CLI_HELP usage output for empty args, help, and --help', async () => {
      for (const argv of [[], ['help'], ['--help']]) {
        const res = await dispatchPublishCliCommand(argv);
        assert.equal(res.ok, true);
        assert.equal(res.body.code, 200);
        assert.equal(res.body.type, 'CLI_HELP');
        assert.ok(res.rawText);
        assert.match(res.rawText, /Usage: build-once-spa-publish/);
      }
    });

    it('should return 400 UNKNOWN_COMMAND when an unrecognized command is supplied', async () => {
      const res = await dispatchPublishCliCommand(['nonexistent-subcommand']);

      assert.equal(res.ok, false);
      assert.equal(res.body.code, 400);
      assert.equal(res.body.type, 'UNKNOWN_COMMAND');
      assert.equal(res.body.message, 'Unknown command: nonexistent-subcommand');
      assert.ok(res.rawText);
      assert.match(res.rawText, /Usage: build-once-spa-publish/);
    });

    it('should render unscoped .npmrc using default registry when --scope and --registry are omitted', async () => {
      const res = await dispatchPublishCliCommand(['render-npmrc']);

      assert.equal(res.ok, true);
      assert.equal(res.body.code, 200);
      assert.equal(res.body.type, 'NPMRC_RENDERED');
      assert.ok(res.rawText);
      assert.ok(res.rawText.includes('registry=https://registry.npmjs.org/'));
      assert.ok(res.rawText.includes('//registry.npmjs.org/:_authToken=${NPM_TOKEN}'));
    });

    it('should return 200 PUBLISH_PLAN_READY for valid packages with --skip-registry-check', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      try {
        const res = await dispatchPublishCliCommand(
          [
            'plan',
            '--packages-dir',
            dir,
            '--registry',
            'https://npm.pkg.github.com',
            '--scope',
            '@openclient',
            '--skip-registry-check',
          ],
          { cwd: dir },
        );

        assert.equal(res.ok, true);
        assert.equal(res.body.code, 200);
        assert.equal(res.body.type, 'PUBLISH_PLAN_READY');
        const planData = res.body.data as PublishPlan;
        assert.equal(planData.counts.publish, 2);
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should return 422 PUBLISH_PLAN_INVALID when a package fails manifest or artifact validation', async () => {
      const dir = await createSampleWorkspace({ valid: false });
      try {
        const res = await dispatchPublishCliCommand(
          ['plan', '--packages-dir', dir, '--skip-registry-check'],
          { cwd: dir },
        );

        assert.equal(res.ok, false);
        assert.equal(res.body.code, 422);
        assert.equal(res.body.type, 'PUBLISH_PLAN_INVALID');
        const planData = res.body.data as PublishPlan;
        assert.equal(planData.counts.invalid, 1);
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should execute dry-run publish forwarding --dry-run, --access, --tag, and --provenance flags', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      const calls: Array<{ cmd: string; args: readonly string[]; cwd: string }> = [];
      try {
        const res = await dispatchPublishCliCommand(
          [
            'publish',
            '--packages-dir',
            dir,
            '--registry',
            'https://registry.internal.example/npm',
            '--tag',
            'next',
            '--access',
            'restricted',
            '--provenance',
            '--dry-run',
            '--skip-registry-check',
          ],
          {
            cwd: dir,
            runner: async (cmd, args, opts) => {
              calls.push({ cmd, args, cwd: opts.cwd });
              return {
                ok: true,
                code: 0,
                stdout: 'dry-run ok',
                stderr: '',
              };
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.body.code, 200);
        assert.equal(res.body.type, 'PUBLISH_COMPLETED');
        assert.equal(calls.length, 2);
        assert.ok(calls[0]?.args.includes('--dry-run'));
        assert.ok(calls[0]?.args.includes('--provenance'));
        assert.ok(calls[0]?.args.includes('restricted'));
        assert.ok(calls[0]?.args.includes('next'));
        const reportData = res.body.data as PublishReport;
        assert.deepEqual(
          reportData.results.map((r) => r.status),
          ['dry-run', 'dry-run'],
        );
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should skip already-published versions idempotently and publish only new packages', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      const calls: Array<{ cmd: string; args: readonly string[]; cwd: string }> = [];
      const mockFetch: FetchLike = async (url) => {
        if (url.includes('core')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ versions: { '1.0.0': {} } }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      };

      try {
        const res = await dispatchPublishCliCommand(
          ['publish', '--packages-dir', dir, '--registry', 'https://registry.example.com'],
          {
            cwd: dir,
            fetchImpl: mockFetch,
            runner: async (cmd, args, opts) => {
              calls.push({ cmd, args, cwd: opts.cwd });
              return {
                ok: true,
                code: 0,
                stdout: 'ok',
                stderr: '',
              };
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(calls.length, 1);
        const reportData = res.body.data as PublishReport;
        assert.deepEqual(
          reportData.results.map((r) => [r.name, r.status]),
          [
            ['@openclient/core', 'skipped'],
            ['@openclient/ui', 'published'],
          ],
        );
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should return 500 PUBLISH_FAILED and halt downstream publishes when a publish command fails', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      let invocations = 0;

      try {
        const res = await dispatchPublishCliCommand(
          ['publish', '--packages-dir', dir, '--skip-registry-check'],
          {
            cwd: dir,
            runner: async () => {
              invocations += 1;
              return {
                ok: false,
                code: 1,
                stdout: '',
                stderr: 'E403 forbidden',
              };
            },
          },
        );

        assert.equal(res.ok, false);
        assert.equal(res.body.code, 500);
        assert.equal(res.body.type, 'PUBLISH_FAILED');
        assert.equal(invocations, 1);
        const reportData = res.body.data as PublishReport;
        assert.equal(reportData.results.length, 1);
        assert.equal(reportData.results[0]?.status, 'failed');
        assert.equal(reportData.results[0]?.reason, 'E403 forbidden');
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });
  });

  describe('executePublishPlan', () => {
    it('should refuse execution and map invalid vs valid entries without calling runner when plan.ok is false', async () => {
      const dir = await createSampleWorkspace({ valid: false });
      let runnerCalled = false;

      try {
        const plan = await buildPublishPlan({ packagesDir: dir, skipRegistryCheck: true });
        assert.equal(plan.ok, false);

        const report = await executePublishPlan(plan, {
          runner: async () => {
            runnerCalled = true;
            return {
              ok: true,
              code: 0,
              stdout: '',
              stderr: '',
            };
          },
        });

        assert.equal(report.ok, false);
        assert.equal(runnerCalled, false);
        assert.deepEqual(
          report.results.map((r) => [r.name, r.status]),
          [
            ['@openclient/broken', 'failed'],
            ['@openclient/core', 'skipped'],
          ],
        );
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should clean up the temporary .npmrc directory even when the publish runner fails with empty stderr', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      let capturedNpmrcPath: string | null = null;
      const oidcArgs: string[][] = [];

      try {
        const plan = await buildPublishPlan({
          packagesDir: dir,
          skipRegistryCheck: true,
          provenance: 'never',
          env: { NPM_TOKEN: 'tok' },
        });
        const report = await executePublishPlan(plan, {
          env: { NPM_TOKEN: 'tok' },
          runner: async (_cmd, args) => {
            const idx = args.indexOf('--userconfig');
            capturedNpmrcPath = idx >= 0 ? (args[idx + 1] ?? null) : null;
            return {
              ok: false,
              code: 42,
              stdout: '',
              stderr: '   ',
            };
          },
        });

        assert.equal(report.ok, false);
        assert.equal(report.results[0]?.reason, 'npm publish exited with code 42');
        assert.ok(capturedNpmrcPath);
        const npmrcPath = capturedNpmrcPath;
        await assert.rejects(() => fs.access(npmrcPath));

        const oidcPlan = await buildPublishPlan({
          packagesDir: dir,
          skipRegistryCheck: true,
          provenance: 'auto',
          env: { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.test' },
        });
        const oidcReport = await executePublishPlan(oidcPlan, {
          env: {}, runner: async (_c, args) => (oidcArgs.push([...args]), {
            ok: true,
            code: 0,
            stdout: '',
            stderr: '',
          })
        });
        assert.equal(oidcReport.ok, true);
        assert.ok(oidcArgs[0]?.includes('--provenance') && !oidcArgs[0]?.includes('--userconfig'));
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });
  });

  describe('defaultCommandRunner', () => {
    it('should return ok true and captured stdout when subprocess exits with code 0', async () => {
      const res = await defaultCommandRunner(
        process.execPath,
        ['-e', 'process.stdout.write("runner-ok")'],
        { cwd: process.cwd(), env: process.env },
      );

      assert.equal(res.ok, true);
      assert.equal(res.code, 0);
      assert.equal(res.stdout, 'runner-ok');
    });

    it('should return ok false with exit code and stderr when subprocess fails', async () => {
      const res = await defaultCommandRunner(
        process.execPath,
        ['-e', 'process.stderr.write("runner-boom"); process.exit(3)'],
        { cwd: process.cwd(), env: process.env },
      );

      assert.equal(res.ok, false);
      assert.equal(res.code, 3);
      assert.equal(res.stderr, 'runner-boom');
    });

    it('should treat npm write-master E403 already-published conflict (CDN read lag) as idempotent skip and continue publishing', async () => {
      const dir = await createSampleWorkspace({ valid: true });
      let callCount = 0;
      try {
        const res = await dispatchPublishCliCommand(
          [
            'publish',
            '--packages-dir',
            dir,
            '--registry',
            'https://registry.npmjs.org/',
            '--skip-registry-check',
          ],
          {
            cwd: dir,
            runner: async () => {
              callCount += 1;
              if (callCount === 1) {
                return {
                  ok: false,
                  code: 1,
                  stdout: '',
                  stderr: 'npm error 403 Forbidden - PUT https://registry.npmjs.org/@openclient%2fcore - You cannot publish over the previously published versions: 1.0.0.',
                };
              }
              return {
                ok: true,
                code: 0,
                stdout: '+ @openclient/ui@1.0.0',
                stderr: '',
              };
            },
          },
        );

        assert.equal(res.ok, true);
        const report = res.body.data as { ok: boolean; results: Array<{ status: string; reason?: string }> };
        assert.equal(report.ok, true);
        assert.equal(report.results.length, 2);
        assert.equal(report.results[0]?.status, 'skipped');
        assert.match(report.results[0]?.reason ?? '', /CDN read lag/);
        assert.equal(report.results[1]?.status, 'published');
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });
  });

  describe('packageValidation, registryConfig, and consumerIntegration edge cases', () => {
    it('should report all missing metadata and missing build artifacts in validatePackageForPublish', async () => {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-val-'));
      try {
        const errors = await validatePackageForPublish({
          name: '',
          version: 'bad',
          dir,
          manifestPath: path.join(dir, 'package.json'),
          manifest: {},
          internalDependencies: [],
        });

        assert.ok(errors.some((e) => e.includes('Missing package "name"')));
        assert.ok(errors.some((e) => e.includes('Invalid semver')));
        assert.ok(errors.some((e) => e.includes('Missing "license"')));
        assert.ok(errors.some((e) => e.includes('must declare "main" or "exports"')));

        const missingArtifactErrors = await validatePackageForPublish({
          name: '@openclient/x',
          version: '1.0.0',
          dir,
          manifestPath: path.join(dir, 'package.json'),
          manifest: {
            license: 'MIT',
            main: './dist/nope.js',
            types: './dist/nope.d.ts',
          },
          internalDependencies: [],
        });
        assert.equal(missingArtifactErrors.length, 2);
        assert.ok(missingArtifactErrors[0]?.includes('Declared main entry does not exist'));
        assert.ok(missingArtifactErrors[1]?.includes('Declared types entry does not exist'));
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    });

    it('should reject unsupported registry URL protocols and propagate HTTP 500 lookup failures', async () => {
      assert.throws(
        () => normalizeRegistryUrl('ftp://registry.example.com'),
        new TypeError('Unsupported npm registry protocol: ftp:'),
      );

      const registry = createRegistryConfig({ registryUrl: 'https://registry.example.com' });
      let authHeader = null;

      await assert.rejects(
        () =>
          checkPackageVersionExists({
            name: '@openclient/core',
            version: '1.0.0',
            registry,
            authToken: 'secret-tok',
            fetchImpl: async (_url, init) => {
              authHeader = init?.headers?.['authorization'] ?? null;
              return { ok: false, status: 500, json: async () => ({}) };
            },
          }),
        /HTTP 500/,
      );
      assert.equal(authHeader, 'Bearer secret-tok');
    });

    it('should support local-file consumer sync mode and report missing versions on registry', async () => {
      const localSync = await syncConsumerPackageDependencies({
        mode: 'local-file',
        packages: [
          { name: '@openclient/core', version: '1.0.0', localPath: '../core' },
          { name: '@openclient/ui', version: '1.0.0' },
        ],
      });
      assert.equal(localSync.ok, true);
      assert.equal(localSync.dependencies['@openclient/core'], 'file:../core');
      assert.equal(localSync.dependencies['@openclient/ui'], '^1.0.0');

      const server = http.createServer((_req, res) => {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end('{}');
      });
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
      });
      try {
        const address = server.address();
        assert.ok(address && typeof address !== 'string');
        const registryUrl = `http://127.0.0.1:${address.port}/`;
        const missingSync = await syncConsumerPackageDependencies({
          registryUrl,
          verifyOnRegistry: true,
          packages: [{ name: '@openclient/missing', version: '9.9.9' }],
        });
        assert.equal(missingSync.ok, false);
        assert.deepEqual(missingSync.missingOnRegistry, ['@openclient/missing@9.9.9']);
        assert.ok(renderNpmrc(createRegistryConfig({ registryUrl })).includes(`registry=${registryUrl}`));
      } finally {
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
      }
    });
  });
});
