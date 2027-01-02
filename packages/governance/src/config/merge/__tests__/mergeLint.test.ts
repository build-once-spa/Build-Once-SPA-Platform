import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { mergeLintConfig } from '../mergeLint.ts';

describe('mergeLintConfig', () => {
  it('returns base when omitted and merges nested strictHygiene, structure, and boundaryDirs', () => {
    assert.equal(mergeLintConfig(DEFAULT_LINT_CONFIG), DEFAULT_LINT_CONFIG);

    const merged = mergeLintConfig(DEFAULT_LINT_CONFIG, {
      skipDirs: ['.venv'],
      strictHygiene: { mode: 'enforce', allowedFiles: ['src/safe.ts'] },
      structure: {
        mode: 'enforce',
        subpathAbsoluteImports: true,
        allowedDirs: ['src/legacy'],
        spaSrcTopology: { mode: 'audit', roots: ['apps/web/src'], allowedRootDirs: ['legacy'] },
        directoryLandingReadmes: {
          mode: 'audit',
          includeDirs: ['guides'],
          exemptions: [{ path: 'docs/generated', reason: 'generated' }],
        },
      },
      boundaryDirs: { platform: ['env'] },
    });

    assert.ok(merged.skipDirs.includes('.venv'));
    assert.equal(merged.strictHygiene.mode, 'enforce');
    assert.deepEqual(merged.strictHygiene.allowedFiles, ['src/safe.ts']);
    assert.equal(merged.structure.subpathAbsoluteImports, true);
    assert.equal(merged.structure.spaSrcTopology.mode, 'audit');
    assert.deepEqual(merged.structure.spaSrcTopology.roots, ['apps/web/src']);
    assert.ok(merged.structure.spaSrcTopology.allowedRootDirs.includes('legacy'));
    assert.equal(merged.structure.directoryLandingReadmes.mode, 'audit');
    assert.ok(merged.structure.directoryLandingReadmes.includeDirs.includes('guides'));
    assert.deepEqual(merged.structure.directoryLandingReadmes.exemptions, [{ path: 'docs/generated', reason: 'generated' }]);
    assert.deepEqual(merged.boundaryDirs.platform, ['env']);
    assert.deepEqual(merged.boundaryDirs.selectors, DEFAULT_LINT_CONFIG.boundaryDirs.selectors);
  });
});
