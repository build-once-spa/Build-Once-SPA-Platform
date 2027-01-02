import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateSophChange,
  finalizeSophReport,
  type MutableAuthorBucket,
} from '../sophAggregator.ts';
import { DEFAULT_SOPH_ATTRIBUTION_CONFIG } from '../sophConfig.ts';
import { SOPH_ATTRIBUTION_KIND } from '../sophRegistries.ts';

describe('sophAggregator', () => {
  it('evaluates changes into author buckets and sorts files and authors deterministically', () => {
    const buckets = new Map<string, MutableAuthorBucket>();
    const files = [
      evaluateSophChange(
        {
          filePath: 'src/b.ts',
          authorId: 'zoe',
          isNewFile: true,
          sophDelta: 1,
        },
        {},
        DEFAULT_SOPH_ATTRIBUTION_CONFIG,
        buckets,
      ),
      evaluateSophChange(
        {
          filePath: 'src/a.ts',
          authorId: 'amy',
          isNewFile: false,
          sophDelta: 2,
        },
        { 'src/a.ts': 'amy' },
        DEFAULT_SOPH_ATTRIBUTION_CONFIG,
        buckets,
      ),
    ];

    const report = finalizeSophReport('agg-test', DEFAULT_SOPH_ATTRIBUTION_CONFIG, files, buckets);
    assert.deepEqual(report.files.map((f) => f.filePath), ['src/a.ts', 'src/b.ts']);
    assert.deepEqual(report.authors.map((a) => a.authorId), ['amy', 'zoe']);
    assert.equal(report.files[0]?.kind, SOPH_ATTRIBUTION_KIND.OWN_MODIFIED);
    assert.equal(report.files[1]?.kind, SOPH_ATTRIBUTION_KIND.INTRODUCED);
  });
});
