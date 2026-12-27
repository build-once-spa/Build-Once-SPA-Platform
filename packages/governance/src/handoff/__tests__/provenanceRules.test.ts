import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateProvenance } from '../provenanceRules.ts';

describe('evaluateProvenance', () => {
  it('flags missing, unobservable, or filler provenance/checkpoint fields and passes observable reports', () => {
    const missing = evaluateProvenance('# Empty report');
    assert.ok(missing.some((f) => f.code === 'handoff-provenance-missing'));
    assert.ok(missing.some((f) => f.code === 'handoff-checkpoints-missing'));

    const unobservable = evaluateProvenance([
      '**Commands/Method:** checked things manually in the terminal earlier today.',
      '**Progress/Checkpoints:**',
      '- Checkpoint 1: did some work.',
      '- Checkpoint 2: TODO later.',
    ].join('\n'));
    assert.ok(unobservable.some((f) => f.code === 'handoff-provenance-unobservable'));
    assert.ok(unobservable.some((f) => f.code === 'handoff-filler-detected'));

    const valid = evaluateProvenance([
      '**Commands/Method:** `npm test` — source: workspace test suite; computed pass counts from TAP output.',
      '**Progress/Checkpoints:**',
      '- Checkpoint 1: compiled package artifacts cleanly.',
      '- Checkpoint 2: verified all unit suites passed.',
    ].join('\n'));
    assert.deepEqual(valid, []);
  });
});
