import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_SOPH_ATTRIBUTION_CONFIG } from '../sophConfig.ts';
import { classifySophChange, resolveDeltaAndPatterns, round4 } from '../sophClassifier.ts';
import { SOPH_ATTRIBUTION_KIND } from '../sophRegistries.ts';

describe('sophClassifier', () => {
  it('classifies introduced vs own-modified vs other-modified and resolves deltas', () => {
    assert.equal(round4(1.23456), 1.2346);

    const intro = classifySophChange(
      { filePath: 'src/new.ts', authorId: 'bob', isNewFile: true },
      {},
      DEFAULT_SOPH_ATTRIBUTION_CONFIG,
    );
    assert.equal(intro.kind, SOPH_ATTRIBUTION_KIND.INTRODUCED);

    const own = classifySophChange(
      { filePath: 'src/own.ts', authorId: 'alice', isNewFile: false },
      { 'src/own.ts': 'alice' },
      DEFAULT_SOPH_ATTRIBUTION_CONFIG,
    );
    assert.equal(own.kind, SOPH_ATTRIBUTION_KIND.OWN_MODIFIED);

    const resolved = resolveDeltaAndPatterns({
      filePath: 'src/own.ts',
      authorId: 'alice',
      beforeContent: 'const x = y as any;',
      afterContent: 'export const ok = Object.freeze({ a: 1 });',
    });
    assert.equal(resolved.sophDelta, 3);
  });
});
