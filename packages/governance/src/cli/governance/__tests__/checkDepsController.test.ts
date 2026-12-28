import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices, dispatchGovernanceCli } from '#cli/core/router.ts';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { LoadedGovernanceConfig } from '#config/loader.ts';
import { handleCheckDeps } from '../checkDepsController.ts';

describe('checkDepsController', () => {
  const defaultCfg = async (): Promise<LoadedGovernanceConfig> => ({
    config: DEFAULT_GOVERNANCE_CONFIG,
    sourcePath: null,
    sourceKind: 'default',
  });

  it('validates mode and numeric depth flags with exitCode 2', async () => {
    const badMode = await handleCheckDeps({
      command: 'check-deps',
      flags: { mode: 'invalid' },
      cwd: '.',
      services: createGovernanceServices({ loadGovernanceConfig: defaultCfg }),
    });
    assert.equal(badMode.statusCode, 400);
    assert.equal(badMode.exitCode, 2);

    const badWarn = await handleCheckDeps({
      command: 'check-deps',
      flags: { 'warn-depth': '-1' },
      cwd: '.',
      services: createGovernanceServices({ loadGovernanceConfig: defaultCfg }),
    });
    assert.equal(badWarn.statusCode, 400);
    assert.equal(badWarn.exitCode, 2);

    const badMax = await handleCheckDeps({
      command: 'check-deps',
      flags: { 'max-depth': 'abc' },
      cwd: '.',
      services: createGovernanceServices({ loadGovernanceConfig: defaultCfg }),
    });
    assert.equal(badMax.statusCode, 400);
    assert.equal(badMax.exitCode, 2);
  });

  it('supports table, markdown, and json outputs and exits 1 when violations exist', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cli-deps-'));
    try {
      await fs.mkdir(path.join(dir, 'packages', 'a'), { recursive: true });
      await fs.mkdir(path.join(dir, 'packages', 'b'), { recursive: true });
      await fs.mkdir(path.join(dir, 'packages', 'c'), { recursive: true });
      await fs.writeFile(path.join(dir, 'packages', 'a', 'package.json'), JSON.stringify({ name: '@acme/a' }));
      await fs.writeFile(path.join(dir, 'packages', 'b', 'package.json'), JSON.stringify({ name: '@acme/b', dependencies: { '@acme/a': '1.0.0' } }));
      await fs.writeFile(path.join(dir, 'packages', 'c', 'package.json'), JSON.stringify({ name: '@acme/c', dependencies: { '@acme/b': '1.0.0' } }));

      const warnRes = await dispatchGovernanceCli([
        'check-deps', '--root', dir, '--mode', 'warn', '--warn-depth', '1', '--markdown',
      ]);
      assert.equal(warnRes.ok, true);
      assert.match(warnRes.rawText ?? '', /## Workspace Dependency-Depth Metrics/);

      const failRes = await dispatchGovernanceCli([
        'check-deps', '--root', dir, '--mode', 'error', '--warn-depth', '1', '--max-depth', '2', '--json',
      ]);
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);
      assert.equal(failRes.exitCode, 1);
      assert.equal(failRes.rawText, undefined);
      const data = failRes.body.data;
      assert.ok(typeof data === 'object' && data !== null);
      const violations = Reflect.get(data, 'violations');
      assert.ok(Array.isArray(violations) && violations.length === 1);

      const exclRes = await dispatchGovernanceCli([
        'check-deps', '--root', dir, '--mode', 'error', '--warn-depth', '1', '--max-depth', '2', '--exclude', '@acme/c',
      ]);
      assert.equal(exclRes.ok, true);
      assert.match(exclRes.rawText ?? '', /Workspace Dependency Depth:/);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
