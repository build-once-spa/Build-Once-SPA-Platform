import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computePipelineHash, createDefaultPipelineSpec } from '../pipelineSpec.ts';

describe('pipelineSpec', () => {
  it('creates default PipelineSpec IR and produces deterministic SHA-256 hash', () => {
    const a = createDefaultPipelineSpec();
    const b = createDefaultPipelineSpec();
    const c = createDefaultPipelineSpec({ name: 'custom-pipeline' });

    assert.equal(a.schemaVersion, '1.0');
    assert.equal(a.steps.length, 4);
    assert.equal(computePipelineHash(a), computePipelineHash(b));
    assert.notEqual(computePipelineHash(a), computePipelineHash(c));
    assert.equal(computePipelineHash(a).length, 64);
  });
});
