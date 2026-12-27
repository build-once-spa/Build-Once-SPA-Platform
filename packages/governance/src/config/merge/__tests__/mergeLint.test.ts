import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_LINT_CONFIG } from '#config/defaults/index.ts';
import { mergeLintConfig } from '../mergeLint.ts';

describe('mergeLintConfig', () => {
  it('returns base when omitted and merges nested strictHygiene, structure, and boundaryDirs', () => {
    assert.equal(mergeLintConfig(DEFAULT_LINT_CONFIG), DEFAULT_LINT_CONFIG);

    const merged = mergeLintConfig(DEFAULT_LINT_CONFIG, {
      skipDirs: ['.venv'],
      strictHygiene: { mode: 'enforce', allowedFiles: ['src/safe.ts'] },
      structure: { mode: 'enforce', subpathAbsoluteImports: true, allowedDirs: ['src/legacy'] },
      boundaryDirs: { platform: ['env'] },
    });

    assert.ok(merged.skipDirs.includes('.venv'));
    assert.equal(merged.strictHygiene.mode, 'enforce');
    assert.deepEqual(merged.strictHygiene.allowedFiles, ['src/safe.ts']);
    assert.equal(merged.structure.subpathAbsoluteImports, true);
    assert.deepEqual(merged.boundaryDirs.platform, ['env']);
    assert.deepEqual(merged.boundaryDirs.selectors, DEFAULT_LINT_CONFIG.boundaryDirs.selectors);
  });
});
