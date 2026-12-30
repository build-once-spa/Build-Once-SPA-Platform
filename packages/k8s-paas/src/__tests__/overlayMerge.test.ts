import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cloneDeep, mergeLayerIntoTarget, recordBaseSources, type WorkloadOverlaySource } from '../overlayMerge.ts';

describe('overlayMerge', () => {
  it('deep-clones and merges overlay layers with sorted provenance', () => {
    const base = { a: 1, nested: { x: 'base', y: 'keep' } };
    const cloned = cloneDeep(base) as Record<string, unknown>;
    const sources: Record<string, WorkloadOverlaySource> = {};

    recordBaseSources(cloned, sources);
    const merged = mergeLayerIntoTarget(cloned, { nested: { x: 'channel' } }, 'channel', sources);

    assert.equal(base.nested.x, 'base');
    assert.deepEqual(merged, { a: 1, nested: { x: 'channel', y: 'keep' } });
    assert.deepEqual(sources, { a: 'base', 'nested.x': 'channel', 'nested.y': 'base' });
  });
});
