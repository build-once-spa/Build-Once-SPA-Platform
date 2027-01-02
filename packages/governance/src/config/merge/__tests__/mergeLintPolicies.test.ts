import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FUNCTIONS_CONFIG,
  DEFAULT_PLACEMENT_CONFIG,
  DEFAULT_SIBLING_PATHS_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
} from '#config/defaults/lintDefaults.ts';
import {
  mergeFunctionsConfig,
  mergePlacementConfig,
  mergeSiblingPaths,
  mergeStrictHygiene,
} from '../mergeLintPolicies.ts';

describe('mergeLintPolicies', () => {
  it('merges siblingPaths and deduplicates siblingRepos and allowedFiles', () => {
    assert.equal(mergeSiblingPaths(DEFAULT_SIBLING_PATHS_CONFIG), DEFAULT_SIBLING_PATHS_CONFIG);

    const merged = mergeSiblingPaths(DEFAULT_SIBLING_PATHS_CONFIG, {
      enabled: true,
      mode: 'enforce',
      siblingRepos: ['../sibling-a', '../sibling-a'],
      allowedFiles: ['src/keep.ts'],
    });
    assert.equal(merged.enabled, true);
    assert.equal(merged.mode, 'enforce');
    assert.ok(merged.siblingRepos.includes('../sibling-a'));
    assert.ok(merged.allowedFiles.includes('src/keep.ts'));
  });

  it('merges strictHygiene flags and allowedFiles', () => {
    assert.equal(mergeStrictHygiene(DEFAULT_STRICT_HYGIENE_CONFIG), DEFAULT_STRICT_HYGIENE_CONFIG);

    const merged = mergeStrictHygiene(DEFAULT_STRICT_HYGIENE_CONFIG, {
      mode: 'enforce',
      noInlineStyles: false,
      allowedFiles: ['src/legacy.ts'],
    });
    assert.equal(merged.mode, 'enforce');
    assert.equal(merged.noInlineStyles, false);
    assert.ok(merged.allowedFiles.includes('src/legacy.ts'));
  });

  it('merges functions strictness, allowedCases overrides, and unioned globs', () => {
    assert.equal(mergeFunctionsConfig(DEFAULT_FUNCTIONS_CONFIG), DEFAULT_FUNCTIONS_CONFIG);

    const baseWithGlobs = mergeFunctionsConfig(DEFAULT_FUNCTIONS_CONFIG, {
      newFilesStrictness: 0.75,
      baseRef: 'origin/release',
      newFiles: ['src/newA.ts'],
      allowedCases: { legacyCompatGlobs: ['src/compat/**'] },
      allowedFiles: ['src/existing.ts'],
    });
    const merged = mergeFunctionsConfig(baseWithGlobs, {
      mode: 'enforce',
      strictness: 0.25,
      newFilesStrictness: 1.0,
      newFiles: ['src/newB.ts'],
      allowedCases: {
        generators: false,
        legacyCompatGlobs: ['src/vendor/**', 'src/compat/**'],
      },
      allowedFiles: ['src/other.ts'],
    });

    assert.equal(merged.mode, 'enforce');
    assert.equal(merged.strictness, 0.25);
    assert.equal(merged.newFilesStrictness, 1.0);
    assert.equal(merged.baseRef, 'origin/release');
    assert.deepEqual(merged.newFiles, ['src/newB.ts']);
    assert.equal(merged.allowedCases.generators, false);
    assert.equal(merged.allowedCases.classMethods, DEFAULT_FUNCTIONS_CONFIG.allowedCases.classMethods);
    assert.deepEqual(merged.allowedCases.legacyCompatGlobs, ['src/compat/**', 'src/vendor/**']);
    assert.deepEqual(merged.allowedFiles, ['src/existing.ts', 'src/other.ts']);
  });

  it('merges placement policy mode, per-package metadata, and unioned lists', () => {
    assert.equal(mergePlacementConfig(DEFAULT_PLACEMENT_CONFIG), DEFAULT_PLACEMENT_CONFIG);
    const base = mergePlacementConfig(DEFAULT_PLACEMENT_CONFIG, {
      packages: { '@acme/core': { environment: 'isomorphic-pure' } },
      multiUtilityPackages: ['@acme/utils'],
    });
    const merged = mergePlacementConfig(base, {
      mode: 'enforce',
      lifecycle: 'prod-runtime',
      packages: { '@acme/core': { lifecycle: 'prod-runtime' }, '@acme/ui': { environment: 'browser-dom' } },
      exemptSubdirs: ['types'],
      checkDependencyGravity: false,
      genericBuckets: ['utils', 'common'],
      skillDomainAffinity: true,
    });
    assert.equal(merged.mode, 'enforce');
    assert.equal(merged.lifecycle, 'prod-runtime');
    assert.deepEqual(merged.packages['@acme/core'], { lifecycle: 'prod-runtime', environment: 'isomorphic-pure' });
    assert.deepEqual(merged.packages['@acme/ui'], { environment: 'browser-dom' });
    assert.deepEqual(merged.multiUtilityPackages, ['@acme/utils']);
    assert.deepEqual(merged.exemptSubdirs, ['types']);
    assert.equal(merged.checkDependencyGravity, false);
    assert.equal(merged.genericBuckets, true);
    assert.deepEqual(merged.genericBucketNames, ['utils', 'common']);
    assert.equal(merged.skillDomainAffinity, true);
  });
});
