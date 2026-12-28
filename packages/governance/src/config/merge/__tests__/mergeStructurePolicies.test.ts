import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
} from '#config/defaults/lintDefaults.ts';
import {
  mergeDependencyDepthConfig,
  mergeDirectoryLandingReadmesConfig,
  mergeSpaSrcTopologyConfig,
} from '../mergeStructurePolicies.ts';

describe('mergeStructurePolicies', () => {
  it('merges SPA topology mode, replaces roots, and unions allowlists', () => {
    const base = mergeSpaSrcTopologyConfig(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG);
    assert.equal(base, DEFAULT_SPA_SRC_TOPOLOGY_CONFIG);

    const merged = mergeSpaSrcTopologyConfig(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, {
      mode: 'audit',
      roots: ['apps/web/src'],
      allowedRootDirs: ['legacy'],
      allowedRootFiles: ['boot.ts'],
    });
    assert.equal(merged.mode, 'audit');
    assert.deepEqual(merged.roots, ['apps/web/src']);
    assert.ok(merged.allowedRootDirs.includes('app'));
    assert.ok(merged.allowedRootDirs.includes('legacy'));
    assert.deepEqual(merged.allowedRootFiles, ['index.ts', 'main.ts', 'boot.ts']);
  });

  it('merges landing README booleans and object overrides with deduped lists and exemptions', () => {
    const disabled = mergeDirectoryLandingReadmesConfig(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, false);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.mode, 'inherit');

    const merged = mergeDirectoryLandingReadmesConfig(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, {
      mode: 'audit',
      includeDirs: ['guides'],
      excludeDirs: ['legacy'],
      exemptions: [
        { path: 'docs/generated', reason: 'generated reference' },
        { path: 'docs/generated', reason: 'updated reason' },
      ],
    });
    assert.equal(merged.enabled, true);
    assert.equal(merged.mode, 'audit');
    assert.ok(merged.includeDirs.includes('docs'));
    assert.ok(merged.includeDirs.includes('guides'));
    assert.ok(merged.excludeDirs.includes('assets'));
    assert.ok(merged.excludeDirs.includes('legacy'));
    assert.deepEqual(merged.exemptions, [{ path: 'docs/generated', reason: 'updated reason' }]);
  });

  it('merges dependencyDepth overrides with deduped excludePackages and optional scope', () => {
    const base = mergeDependencyDepthConfig(DEFAULT_DEPENDENCY_DEPTH_CONFIG);
    assert.equal(base, DEFAULT_DEPENDENCY_DEPTH_CONFIG);

    const first = mergeDependencyDepthConfig(DEFAULT_DEPENDENCY_DEPTH_CONFIG, {
      mode: 'warn',
      packagesDir: 'libs',
      scope: '@acme/',
      warnDepth: 2,
      maxDepth: 3,
      excludePackages: ['@acme/all'],
    });
    assert.equal(first.mode, 'warn');
    assert.equal(first.packagesDir, 'libs');
    assert.equal(first.scope, '@acme/');
    assert.equal(first.warnDepth, 2);
    assert.equal(first.maxDepth, 3);
    assert.deepEqual(first.excludePackages, ['@acme/all']);

    const second = mergeDependencyDepthConfig(first, {
      mode: 'error',
      excludePackages: ['@acme/umbrella'],
    });
    assert.equal(second.mode, 'error');
    assert.equal(second.scope, '@acme/');
    assert.deepEqual(second.excludePackages, ['@acme/all', '@acme/umbrella']);
  });
});
