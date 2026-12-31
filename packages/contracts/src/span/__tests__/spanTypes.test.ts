import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  CoupledSpan,
  SpanCoverageMismatch,
  SpanCoverageResult,
} from '../index.ts';

describe('@build-once-spa/contracts/span', () => {
  it('exposes zero runtime keys and enforces pure structural CoupledSpan types', async () => {
    const runtimeModule = await import('../index.ts');
    assert.deepEqual(Object.keys(runtimeModule), []);

    type RouteId = 'home' | 'library';
    const span: CoupledSpan<RouteId, { path: string }, () => string> = {
      primary: {
        home: { path: '/' },
        library: { path: '/library' },
      },
      companion: {
        home: () => 'home-view',
        library: () => 'library-view',
      },
    };

    const mismatch: SpanCoverageMismatch<RouteId> = {
      missingInCompanion: [],
      extraInCompanion: [],
    };
    const result: SpanCoverageResult<RouteId> = {
      ok: true,
      primaryCount: 2,
      companionCount: 2,
      mismatch,
    };

    assert.equal(span.primary.home.path, '/');
    assert.equal(span.companion.library(), 'library-view');
    assert.equal(result.ok, true);
  });
});
