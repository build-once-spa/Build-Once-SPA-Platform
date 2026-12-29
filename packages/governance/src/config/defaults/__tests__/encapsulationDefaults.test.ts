import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from '../encapsulationDefaults.ts';

describe('encapsulationDefaults', () => {
  it('defines backwards-compatible off defaults with maxDepth 2, maxValueExports 4, and test-only export guards', () => {
    assert.deepEqual(DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG, {
      mode: 'off',
      maxDepth: 2,
      scope: 'new-files',
      baseRef: 'origin/main',
    });
    assert.deepEqual(DEFAULT_MODULE_EXPORTS_CONFIG, {
      mode: 'off',
      maxValueExports: 4,
      scope: 'new-files',
      baseRef: 'origin/main',
      excludeBarrels: true,
      excludeTypeModules: true,
      excludeTests: true,
      allowlist: [],
    });
    assert.deepEqual(DEFAULT_UNUSED_SYMBOLS_CONFIG, {
      mode: 'off',
      scope: 'new-files',
      baseRef: 'origin/main',
      checkUnusedImports: true,
      checkUnusedExports: true,
      includeTestsAsConsumers: false,
      excludeBarrels: true,
      excludeEntrypoints: true,
      allowlist: [],
    });
    assert.deepEqual(DEFAULT_GRANULAR_IMPORTS_CONFIG, {
      mode: 'off',
      scope: 'new-files',
      baseRef: 'origin/main',
      allowNamespaceFor: ['node:*', 'typescript'],
      checkPreferSubpath: true,
      checkNoNamespaceImport: true,
      checkNoWildcardReexport: true,
      checkNoLocalWildcardReexport: true,
      checkStrictTypeOnlyImports: true,
      checkNoSelfBarrelImport: true,
      checkNoUndeclaredBarrelFile: false,
      checkNoInternalBarrelImport: false,
      allowlist: [],
    });
  });
});
