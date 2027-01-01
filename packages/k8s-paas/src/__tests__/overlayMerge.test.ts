import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WORKLOAD_OVERLAY_SOURCE,
  cloneDeep,
  isWorkloadOverlaySource,
  mergeLayerIntoTarget,
  recordBaseSources,
  type WorkloadOverlayProvenanceMap,
  type WorkloadOverlayRecord,
} from '../overlayMerge.ts';

describe('overlayMerge', () => {
  it('exports frozen WORKLOAD_OVERLAY_SOURCE enum and isWorkloadOverlaySource guard', () => {
    assert.equal(Object.isFrozen(WORKLOAD_OVERLAY_SOURCE), true);
    for (const value of Object.values(WORKLOAD_OVERLAY_SOURCE)) {
      assert.equal(isWorkloadOverlaySource(value), true);
    }
    assert.equal(isWorkloadOverlaySource('unknown'), false);
    assert.equal(isWorkloadOverlaySource(42), false);
  });

  it('deep-clones and merges overlay layers with sorted provenance', () => {
    const base = { a: 1, nested: { x: 'base', y: 'keep' } };
    const cloned = cloneDeep(base) as WorkloadOverlayRecord;
    const sources: WorkloadOverlayProvenanceMap = {};

    recordBaseSources(cloned, sources);
    const merged = mergeLayerIntoTarget(cloned, { nested: { x: 'channel' } }, WORKLOAD_OVERLAY_SOURCE.CHANNEL, sources);

    assert.equal(base.nested.x, 'base');
    assert.deepEqual(merged, { a: 1, nested: { x: 'channel', y: 'keep' } });
    assert.deepEqual(sources, { a: 'base', 'nested.x': 'channel', 'nested.y': 'base' });
  });
});
