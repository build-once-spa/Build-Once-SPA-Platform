import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildUxFloorEvalExpression } from '../uxFloorEvalExpression.ts';

describe('uxFloorEvalExpression', () => {
  it('embeds default prose bounds and minTargetPx into the browser evaluation expression', () => {
    const expr = buildUxFloorEvalExpression({ minTargetPx: 24 });

    assert.equal(expr.startsWith('(() => {'), true);
    assert.equal(expr.includes('r.width < 24 || r.height < 24'), true);
    assert.equal(expr.includes('approxCh < 50) || approxCh > 75'), true);
    assert.equal(expr.includes('([])'), true);
  });

  it('embeds custom prose bounds and serialized state probes', () => {
    const expr = buildUxFloorEvalExpression({
      minTargetPx: 44,
      minProseCh: 45,
      maxProseCh: 80,
      stateProbes: [{ state: 'empty', selector: '[data-state="empty"]' }],
    });

    assert.equal(expr.includes('r.width < 44 || r.height < 44'), true);
    assert.equal(expr.includes('approxCh < 45) || approxCh > 80'), true);
    assert.equal(expr.includes('[data-state=\\"empty\\"]'), true);
  });
});
