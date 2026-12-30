import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchPublishCliCommand } from '../../index.ts';

describe('api-diff and check-semver CLI commands', () => {
  it('runs api-diff and check-semver against .d.ts fixtures and package.json', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'npm-pub-api-diff-'));
    try {
      const beforePath = path.join(tmpDir, 'before.d.ts');
      const afterPath = path.join(tmpDir, 'after.d.ts');
      await writeFile(beforePath, 'export declare function run(id: string): void;\n', 'utf8');
      await writeFile(afterPath, 'export declare function run(id: number): void;\n', 'utf8');
      await writeFile(path.join(tmpDir, 'package.json'), JSON.stringify({ name: '@acme/pkg', version: '1.1.0' }), 'utf8');

      const diffOk = await dispatchPublishCliCommand(['api-diff', '--before', 'before.d.ts', '--after', 'after.d.ts'], { cwd: tmpDir });
      assert.equal(diffOk.ok, true);
      assert.equal(diffOk.body.code, 200);
      assert.equal(diffOk.body.type, 'API_SURFACE_DIFF');

      const diffFail = await dispatchPublishCliCommand(['api-diff', '--before', 'before.d.ts', '--after', 'after.d.ts', '--fail-on-breaking'], { cwd: tmpDir });
      assert.equal(diffFail.ok, false);
      assert.equal(diffFail.body.code, 422);
      assert.equal(diffFail.body.type, 'API_SURFACE_BREAKING');

      const semverFail = await dispatchPublishCliCommand(['check-semver', '--before', 'before.d.ts', '--after', 'after.d.ts', '--base-version', '1.0.0'], { cwd: tmpDir });
      assert.equal(semverFail.ok, false);
      assert.equal(semverFail.body.code, 422);
      assert.equal(semverFail.body.type, 'SEMVER_COMPLIANCE_FAILED');

      const semverWaived = await dispatchPublishCliCommand([
        'check-semver',
        '--before', 'before.d.ts',
        '--after', 'after.d.ts',
        '--base-version', '1.0.0',
        '--waiver', 'Approved breaking hotfix',
      ], { cwd: tmpDir });
      assert.equal(semverWaived.ok, true);
      assert.equal(semverWaived.body.code, 200);
      assert.equal(semverWaived.body.type, 'SEMVER_COMPLIANCE_PASSED');

      const missingArgs = await dispatchPublishCliCommand(['api-diff'], { cwd: tmpDir });
      assert.equal(missingArgs.ok, false);
      assert.equal(missingArgs.body.code, 400);
      assert.equal(missingArgs.body.type, 'INVALID_CLI_ARGS');
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
