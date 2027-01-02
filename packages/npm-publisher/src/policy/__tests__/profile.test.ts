import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  PUBLISH_POLICY_SCHEMA_VERSION,
  PublishPolicyError,
  buildPublishPlan,
  dispatchPublishCliCommand,
  executePublishPlan,
  formatChannelVersion,
  resolvePublishPolicyProfile,
} from '#npm-publisher/index';

const createFixturePackage = async (rootDir: string, name: string, version: string): Promise<string> => {
  const pkgDir = path.join(rootDir, name.replace('@', '').replace('/', '-'));
  await fs.mkdir(path.join(pkgDir, 'dist'), { recursive: true });
  await fs.writeFile(path.join(pkgDir, 'dist', 'index.js'), 'export const ok = true;\n', 'utf8');
  await fs.writeFile(path.join(pkgDir, 'dist', 'index.d.ts'), 'export declare const ok: boolean;\n', 'utf8');
  await fs.writeFile(
    path.join(pkgDir, 'package.json'),
    JSON.stringify({
      name,
      version,
      license: 'MIT',
      main: './dist/index.js',
      types: './dist/index.d.ts',
    }, null, 2),
    'utf8',
  );
  return pkgDir;
};

describe('npm-publisher policy profile', () => {
  it('maps dev/stg/prd channels to alpha/beta/rc suffixes and honors precedence without leaking secrets', () => {
    const dev = resolvePublishPolicyProfile({
      profile: 'prerelease',
      channel: 'dev',
      prereleaseId: 3,
    }, {});
    const stg = resolvePublishPolicyProfile({ profile: 'prerelease', channel: 'stg' }, {});
    const prdPre = resolvePublishPolicyProfile({ profile: 'prerelease', channel: 'prd' }, {});
    const prdRel = resolvePublishPolicyProfile({ profile: 'release', channel: 'prd' }, {
      NPM_PUBLISH_PROFILE: 'prerelease',
      NPM_PUBLISH_CHANNEL: 'dev',
      NPM_PUBLISH_SIGNATURE_KEY: 'secret-signing-key',
    });

    assert.equal(dev.schemaVersion, PUBLISH_POLICY_SCHEMA_VERSION);
    assert.equal(formatChannelVersion('1.2.3', dev), '1.2.3-alpha.3');
    assert.equal(dev.distTag, 'dev');
    assert.equal(formatChannelVersion('1.2.3', stg), '1.2.3-beta.0');
    assert.equal(stg.distTag, 'stg');
    assert.equal(formatChannelVersion('1.2.3', prdPre), '1.2.3-rc.0');
    assert.equal(prdPre.distTag, 'rc');
    assert.equal(formatChannelVersion('1.2.3-beta.1', prdRel), '1.2.3');
    assert.equal(prdRel.distTag, 'latest');
    assert.equal(prdRel.signatureSatisfied, true);
    assert.equal(JSON.stringify(prdRel).includes('secret-signing-key'), false);
  });

  it('throws typed PublishPolicyError for invalid profile, channel, or semver', () => {
    assert.throws(
      () => resolvePublishPolicyProfile({ profile: 'nightly' }, {}),
      (err: unknown) => err instanceof PublishPolicyError && err.code === 'INVALID_POLICY_PROFILE',
    );
    assert.throws(
      () => resolvePublishPolicyProfile({ channel: 'qa' }, {}),
      (err: unknown) => err instanceof PublishPolicyError && err.code === 'INVALID_POLICY_CHANNEL',
    );
    const policy = resolvePublishPolicyProfile({ profile: 'prerelease', channel: 'stg' }, {});
    assert.throws(
      () => formatChannelVersion('not-a-semver', policy),
      (err: unknown) => err instanceof PublishPolicyError && err.code === 'INVALID_SEMVER_FOR_CHANNEL',
    );
  });

  it('stages effective prerelease version during executePublishPlan and returns 422 on invalid CLI channel', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-policy-cli-'));
    try {
      const pkgDir = await createFixturePackage(tmpRoot, '@acme/cli-pkg', '2.0.0');
      const badRes = await dispatchPublishCliCommand([
        'plan',
        '--packages-dir',
        tmpRoot,
        '--channel',
        'invalid',
      ], { cwd: tmpRoot });
      assert.equal(badRes.ok, false);
      assert.equal(badRes.body.code, 422);
      assert.equal(badRes.body.type, 'INVALID_POLICY_CHANNEL');

      const observedVersions: string[] = [];
      const observedArgs: string[][] = [];
      const execRes = await dispatchPublishCliCommand(
        [
          'publish',
          '--packages-dir',
          tmpRoot,
          '--profile',
          'prerelease',
          '--channel',
          'dev',
          '--prerelease-id',
          '7',
          '--skip-registry-check',
          '--dry-run',
        ],
        {
          cwd: tmpRoot,
          runner: async (_cmd, args, opts) => {
            observedArgs.push([...args]);
            const manifest = JSON.parse(await fs.readFile(path.join(opts.cwd, 'package.json'), 'utf8')) as { version: string };
            observedVersions.push(manifest.version);
            return {
              ok: true,
              code: 0,
              stdout: 'ok',
              stderr: '',
            };
          },
        },
      );

      assert.equal(execRes.ok, true);
      assert.deepEqual(observedVersions, ['2.0.0-alpha.7']);
      assert.equal(observedArgs[0]?.includes('dev'), true);
      const restored = JSON.parse(await fs.readFile(path.join(pkgDir, 'package.json'), 'utf8')) as { version: string };
      assert.equal(restored.version, '2.0.0');

      const directPlan = await buildPublishPlan({
        packagesDir: tmpRoot,
        profile: 'prerelease',
        channel: 'prd',
        prereleaseId: '1',
        skipRegistryCheck: true,
        dryRun: true,
      });
      const directReport = await executePublishPlan(directPlan, {
        dryRun: true,
        runner: async () => ({
          ok: true,
          code: 0,
          stdout: 'ok',
          stderr: '',
        }),
      });
      assert.equal(directReport.ok, true);
      assert.equal(directReport.results[0]?.version, '2.0.0-rc.1');
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
