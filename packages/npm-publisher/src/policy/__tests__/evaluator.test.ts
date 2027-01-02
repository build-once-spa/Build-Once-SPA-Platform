import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildPublishPlan,
  compareSemver,
  evaluateLatestTagProtection,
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

describe('npm-publisher policy evaluator', () => {
  it('blocks latest-tag overwrite for prereleases and downgrades unless forceLatestTag is set', () => {
    const pre = resolvePublishPolicyProfile({
      profile: 'prerelease',
      channel: 'stg',
      tag: 'latest',
    }, {});
    assert.match(
      evaluateLatestTagProtection({
        packageName: '@acme/pkg',
        effectiveVersion: '1.0.0-beta.0',
        distTag: 'latest',
        policy: pre,
      }) ?? '',
      /Blocked: prerelease channel/,
    );

    const forcedPre = resolvePublishPolicyProfile({
      profile: 'prerelease',
      channel: 'stg',
      tag: 'latest',
      forceLatestTag: true,
    }, {});
    assert.equal(
      evaluateLatestTagProtection({
        packageName: '@acme/pkg',
        effectiveVersion: '1.0.0-beta.0',
        distTag: 'latest',
        policy: forcedPre,
      }),
      null,
    );

    const rel = resolvePublishPolicyProfile({ profile: 'release', channel: 'prd' }, {});
    assert.equal(compareSemver('1.2.4', '1.2.3'), 1);
    assert.equal(
      evaluateLatestTagProtection({
        packageName: '@acme/pkg',
        effectiveVersion: '1.2.4',
        distTag: 'latest',
        policy: rel,
        registryLatestVersion: '1.2.3',
      }),
      null,
    );
    assert.match(
      evaluateLatestTagProtection({
        packageName: '@acme/pkg',
        effectiveVersion: '1.2.2',
        distTag: 'latest',
        policy: rel,
        registryLatestVersion: '1.2.3',
      }) ?? '',
      /overwrite\/downgrade existing latest/,
    );
  });

  it('verifies policy fixture suffix, idempotent skip, latest-tag block, and signature gate', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-policy-fixture-'));
    try {
      await createFixturePackage(tmpRoot, '@acme/core', '1.2.0');
      await createFixturePackage(tmpRoot, '@acme/ui', '1.2.0');

      const fetchMock = async (url: string) => {
        if (url.endsWith('%2fcore')) {
          return {
            status: 200,
            ok: true,
            json: async () => ({ versions: { '1.2.0-beta.2': {} }, 'dist-tags': { latest: '1.2.0' } }),
          };
        }
        return {
          status: 200,
          ok: true,
          json: async () => ({ versions: {}, 'dist-tags': { latest: '1.2.0' } }),
        };
      };

      const plan = await buildPublishPlan({
        packagesDir: tmpRoot,
        profile: 'prerelease',
        channel: 'stg',
        prereleaseId: '2',
        fetchImpl: fetchMock,
      });

      assert.equal(plan.ok, true);
      assert.equal(plan.policy?.prereleaseSuffix, 'beta');
      assert.equal(plan.entries[0]?.action, 'skip-existing');
      assert.equal(plan.entries[0]?.effectiveVersion, '1.2.0-beta.2');
      assert.equal(plan.entries[1]?.action, 'publish');
      assert.equal(plan.entries[1]?.effectiveVersion, '1.2.0-beta.2');

      const blockedLatest = await buildPublishPlan({
        packagesDir: tmpRoot,
        profile: 'prerelease',
        channel: 'stg',
        tag: 'latest',
        skipRegistryCheck: true,
      });
      assert.equal(blockedLatest.ok, false);
      assert.equal(blockedLatest.entries[0]?.action, 'invalid');

      const missingSig = await buildPublishPlan({
        packagesDir: tmpRoot,
        profile: 'release',
        channel: 'prd',
        skipRegistryCheck: true,
        env: {},
      });
      assert.equal(missingSig.ok, false);
      assert.match(missingSig.entries[0]?.reason ?? '', /Signature required/);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
