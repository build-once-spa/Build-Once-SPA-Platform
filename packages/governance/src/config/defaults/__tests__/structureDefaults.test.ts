import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from '../encapsulationDefaults.ts';
import {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_RUNTIME_ENGINES_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
} from '../structureDefaults.ts';

describe('structureDefaults', () => {
  it('defines opt-in SPA topology and curated landing README defaults', () => {
    assert.equal(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.mode, 'off');
    assert.deepEqual(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.roots, ['src']);
    assert.deepEqual(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.allowedRootFiles, ['index.ts', 'main.ts']);
    assert.ok(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.allowedRootDirs.includes('routes'));
    assert.equal(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.mode, 'inherit');
    assert.deepEqual(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.includeDirs, DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS);
    assert.deepEqual(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.excludeDirs, DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.spaSrcTopology, DEFAULT_SPA_SRC_TOPOLOGY_CONFIG);
    assert.equal(DEFAULT_DEPENDENCY_DEPTH_CONFIG.mode, 'off');
    assert.equal(DEFAULT_DEPENDENCY_DEPTH_CONFIG.packagesDir, 'packages');
    assert.equal(DEFAULT_DEPENDENCY_DEPTH_CONFIG.warnDepth, 3);
    assert.equal(DEFAULT_DEPENDENCY_DEPTH_CONFIG.maxDepth, 4);
    assert.deepEqual(DEFAULT_DEPENDENCY_DEPTH_CONFIG.excludePackages, []);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.dependencyDepth, DEFAULT_DEPENDENCY_DEPTH_CONFIG);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.upwardImportDepth, DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.moduleExports, DEFAULT_MODULE_EXPORTS_CONFIG);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.unusedSymbols, DEFAULT_UNUSED_SYMBOLS_CONFIG);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.granularImports, DEFAULT_GRANULAR_IMPORTS_CONFIG);
    assert.equal(DEFAULT_RUNTIME_ENGINES_CONFIG.enabled, false);
    assert.equal(DEFAULT_RUNTIME_ENGINES_CONFIG.minNodeLtsMajor, 22);
    assert.equal(DEFAULT_RUNTIME_ENGINES_CONFIG.minCliNodeRange, '>=22.18.0');
    assert.equal(DEFAULT_STRUCTURE_CONFIG.runtimeEngines, DEFAULT_RUNTIME_ENGINES_CONFIG);
  });
});
