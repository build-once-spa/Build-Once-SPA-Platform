import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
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
  });
});
