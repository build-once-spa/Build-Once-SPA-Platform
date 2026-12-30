import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  computeDependencyWaves,
  planWorkspaceWaves,
  type WorkspaceManifest,
} from '../workspace-wave-planner.ts';

function makeManifest(name: string, relDir: string, internalDeps: readonly string[]): WorkspaceManifest {
  return {
    name,
    dir: path.join(os.tmpdir(), relDir),
    relDir,
    scripts: { build: 'tsc' },
    internalDeps,
  };
}

describe('tools/workspace-wave-planner', () => {
  it('groups repository packages and examples into valid topological waves', () => {
    const rootDir = path.resolve(import.meta.dirname, '../..');
    const pkgWaves = planWorkspaceWaves(rootDir, 'build:packages');
    assert.equal(pkgWaves.length, 3);
    assert.deepEqual(
      pkgWaves[0]?.map((t) => t.label).sort(),
      [
        '@build-once-spa/app-boot',
        '@build-once-spa/cdk-spa-preview',
        '@build-once-spa/contracts',
        '@build-once-spa/create-app',
        '@build-once-spa/docs-tooling',
        '@build-once-spa/k8s-paas',
        '@build-once-spa/math',
        '@build-once-spa/npm-publisher',
        '@build-once-spa/runtime-base-path',
      ],
    );
    assert.equal(pkgWaves[1]?.length, 6);
    assert.deepEqual(
      pkgWaves[2]?.map((t) => t.label).sort(),
      ['@build-once-spa/agentic', '@build-once-spa/deploy-cli'],
    );

    const fullWaves = planWorkspaceWaves(rootDir, 'build');
    assert.equal(fullWaves.length, 4);
    assert.equal(fullWaves[3]?.length, 4);

    const typecheckWaves = planWorkspaceWaves(rootDir, 'typecheck:only');
    assert.equal(typecheckWaves.length, 1);
    assert.equal(typecheckWaves[0]?.length, 26);
  });

  it('throws on circular workspace dependencies', () => {
    assert.throws(
      () =>
        computeDependencyWaves([
          makeManifest('@a/one', 'packages/one', ['@a/two']),
          makeManifest('@a/two', 'packages/two', ['@a/one']),
        ]),
      /Circular or unresolved workspace dependency/,
    );
  });
});
