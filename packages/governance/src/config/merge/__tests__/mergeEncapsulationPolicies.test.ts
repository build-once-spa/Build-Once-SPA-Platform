import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from '#config/defaults/encapsulationDefaults.ts';
import {
  mergeGranularImportsConfig,
  mergeModuleExportsConfig,
  mergeUnusedSymbolsConfig,
  mergeUpwardImportDepthConfig,
} from '../mergeEncapsulationPolicies.ts';

describe('mergeEncapsulationPolicies', () => {
  it('merges upwardImportDepth scalars and optional newFiles list cleanly', () => {
    assert.equal(mergeUpwardImportDepthConfig(DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG), DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG);

    const first = mergeUpwardImportDepthConfig(DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG, {
      mode: 'error',
      maxDepth: 2,
      newFiles: ['src/a.ts'],
    });
    assert.equal(first.mode, 'error');
    assert.equal(first.maxDepth, 2);
    assert.deepEqual(first.newFiles, ['src/a.ts']);

    const second = mergeUpwardImportDepthConfig(first, { mode: 'warn', scope: 'all' });
    assert.equal(second.mode, 'warn');
    assert.equal(second.scope, 'all');
    assert.deepEqual(second.newFiles, ['src/a.ts']);
  });

  it('merges moduleExports and unusedSymbols overrides with unioned allowlists', () => {
    const modFirst = mergeModuleExportsConfig(DEFAULT_MODULE_EXPORTS_CONFIG, {
      mode: 'error',
      maxValueExports: 4,
      maxTotalExports: 8,
      allowlist: ['packages/a/src/constants.ts'],
    });
    const modSecond = mergeModuleExportsConfig(modFirst, { allowlist: ['packages/b/src/tokens.ts'] });
    assert.equal(modSecond.maxValueExports, 4);
    assert.equal(modSecond.maxTotalExports, 8);
    assert.deepEqual(modSecond.allowlist, ['packages/a/src/constants.ts', 'packages/b/src/tokens.ts']);

    const unused = mergeUnusedSymbolsConfig(DEFAULT_UNUSED_SYMBOLS_CONFIG, {
      mode: 'error',
      includeTestsAsConsumers: true,
      allowlist: ['src/publicApi.ts'],
    });
    assert.equal(unused.mode, 'error');
    assert.equal(unused.includeTestsAsConsumers, true);
    assert.deepEqual(unused.allowlist, ['src/publicApi.ts']);
  });

  it('merges granularImports scalars and unions allowNamespaceFor and allowlist', () => {
    assert.equal(mergeGranularImportsConfig(DEFAULT_GRANULAR_IMPORTS_CONFIG), DEFAULT_GRANULAR_IMPORTS_CONFIG);

    const first = mergeGranularImportsConfig(DEFAULT_GRANULAR_IMPORTS_CONFIG, {
      mode: 'warn',
      scope: 'all',
      allowNamespaceFor: ['aws-cdk-lib'],
      allowlist: ['src/legacy/**'],
    });
    assert.equal(first.mode, 'warn');
    assert.equal(first.scope, 'all');
    assert.deepEqual(first.allowNamespaceFor, ['node:*', 'typescript', 'aws-cdk-lib']);

    const second = mergeGranularImportsConfig(first, {
      mode: 'error',
      allowNamespaceFor: ['typescript', '@openwebclient/chunks/*'],
      checkNoSelfBarrelImport: false,
      checkNoLocalWildcardReexport: false,
    });
    assert.equal(second.mode, 'error');
    assert.equal(second.checkNoSelfBarrelImport, false);
    assert.equal(second.checkNoLocalWildcardReexport, false);
    assert.deepEqual(second.allowNamespaceFor, [
      'node:*',
      'typescript',
      'aws-cdk-lib',
      '@openwebclient/chunks/*',
    ]);
    assert.deepEqual(second.allowlist, ['src/legacy/**']);
  });
});
