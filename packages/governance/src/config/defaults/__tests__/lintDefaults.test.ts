import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_EMPTY_DIRS_CONFIG,
  DEFAULT_LINT_CONFIG,
  DEFAULT_SIBLING_PATHS_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
} from '../lintDefaults.ts';

describe('lintDefaults', () => {
  it('provides safe opt-out defaults for strict hygiene and structure policies', () => {
    assert.equal(DEFAULT_EMPTY_DIRS_CONFIG.mode, 'enforce');
    assert.equal(DEFAULT_SIBLING_PATHS_CONFIG.mode, 'enforce');
    assert.equal(DEFAULT_STRICT_HYGIENE_CONFIG.mode, 'off');
    assert.equal(DEFAULT_STRUCTURE_CONFIG.mode, 'off');
    assert.equal(DEFAULT_STRUCTURE_CONFIG.softMaxLoc, 150);
    assert.equal(DEFAULT_STRUCTURE_CONFIG.hardMaxLoc, 250);
    assert.equal(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.mode, 'off');
    assert.deepEqual(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.roots, ['src']);
    assert.deepEqual(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.allowedRootFiles, ['index.ts', 'main.ts']);
    assert.ok(DEFAULT_SPA_SRC_TOPOLOGY_CONFIG.allowedRootDirs.includes('features'));
    assert.equal(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.mode, 'inherit');
    assert.ok(DEFAULT_DIRECTORY_LANDING_READMES_CONFIG.includeDirs.includes('docs'));
    assert.ok(DEFAULT_STRUCTURE_CONFIG.spaSrcTopology === DEFAULT_SPA_SRC_TOPOLOGY_CONFIG);
    assert.ok(DEFAULT_LINT_CONFIG.skipDirs.includes('node_modules'));
  });
});
