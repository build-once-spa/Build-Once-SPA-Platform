import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONTENDED_SINGLETONS,
  detectContendedSingletonOverlaps,
  isContendedSingletonFile,
} from '../contendedSingletonCheck.ts';

describe('lint/parallelConflicts/contendedSingletonCheck', () => {
  it('freezes DEFAULT_CONTENDED_SINGLETONS and matches default contended paths', () => {
    assert.equal(Object.isFrozen(DEFAULT_CONTENDED_SINGLETONS), true);
    assert.equal(isContendedSingletonFile('rules/rfc-manifest.json'), true);
    assert.equal(isContendedSingletonFile('CHANGELOG.md'), true);
    assert.equal(isContendedSingletonFile('hooks/hooks.json'), true);
    assert.equal(isContendedSingletonFile('package.json'), true);
    assert.equal(isContendedSingletonFile('packages/governance/src/registry.ts'), true);
    assert.equal(isContendedSingletonFile('registry.ts'), true);
    assert.equal(isContendedSingletonFile('packages/ui/src/sbcTags.ts'), true);
    assert.equal(isContendedSingletonFile('packages/governance/src/lint/index.ts'), false);
  });

  it('detects exact colliding (file, branches[]) pairs across parallel branch diffs', () => {
    const overlaps = detectContendedSingletonOverlaps([
      {
        branch: 'feat/609-init',
        files: [
          'packages/governance/src/index.ts',
          'rules/rfc-manifest.json',
          'packages/ui/src/sbcTags.ts',
        ],
      },
      {
        branch: 'feat/610-ingest',
        files: [
          'rules/rfc-manifest.json',
          'CHANGELOG.md',
          'packages/governance/src/registry.ts',
        ],
      },
      {
        branch: 'feat/682-ratchets',
        files: [
          'packages/ui/src/sbcTags.ts',
          'packages/governance/src/lint/index.ts',
        ],
      },
    ]);

    assert.deepEqual(overlaps, [
      {
        file: 'packages/ui/src/sbcTags.ts',
        branches: ['feat/609-init', 'feat/682-ratchets'],
      },
      {
        file: 'rules/rfc-manifest.json',
        branches: ['feat/609-init', 'feat/610-ingest'],
      },
    ]);
  });

  it('returns empty array when branches touch disjoint files and supports custom patterns', () => {
    assert.deepEqual(
      detectContendedSingletonOverlaps([
        { branch: 'feat/a', files: ['CHANGELOG.md'] },
        { branch: 'feat/b', files: ['package.json'] },
      ]),
      [],
    );

    assert.deepEqual(
      detectContendedSingletonOverlaps(
        [
          { branch: 'feat/a', files: ['src/custom.lock'] },
          { branch: 'feat/b', files: ['src/custom.lock'] },
        ],
        ['**/*.lock'],
      ),
      [{ file: 'src/custom.lock', branches: ['feat/a', 'feat/b'] }],
    );
  });
});
