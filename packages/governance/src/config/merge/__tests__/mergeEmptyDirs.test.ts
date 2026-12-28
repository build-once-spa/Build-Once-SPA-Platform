import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EMPTY_DIRS_CONFIG } from '#config/defaults/lintDefaults.ts';
import { mergeEmptyDirsConfig } from '../mergeEmptyDirs.ts';

describe('mergeEmptyDirsConfig', () => {
  it('returns base when override is omitted and deduplicates excludeDirs/allowlist', () => {
    assert.equal(mergeEmptyDirsConfig(DEFAULT_EMPTY_DIRS_CONFIG), DEFAULT_EMPTY_DIRS_CONFIG);

    const merged = mergeEmptyDirsConfig(DEFAULT_EMPTY_DIRS_CONFIG, {
      mode: 'audit',
      excludeDirs: ['dist', '.venv'],
      allowlist: ['packages/empty-placeholder'],
    });
    assert.equal(merged.mode, 'audit');
    assert.equal(merged.excludeDirs.filter((d) => d === 'dist').length, 1);
    assert.ok(merged.excludeDirs.includes('.venv'));
    assert.deepEqual(merged.allowlist, ['packages/empty-placeholder']);
  });
});
