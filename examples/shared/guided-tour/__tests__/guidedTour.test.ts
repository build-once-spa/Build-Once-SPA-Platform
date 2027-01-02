import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createGuidedTourState,
  markTourStepComplete,
  renderGuidedTourBar,
} from '../guidedTour.ts';

describe('examples/shared guidedTour', () => {
  it('tracks step completion transitions and renders expanded vs dismissed tour bars', () => {
    const state = createGuidedTourState();
    const steps = [
      {
        id: 's1',
        prompt: 'Step one',
        why: 'Why one',
        targetSelector: '#sec-1',
      },
      { id: 's2', prompt: 'Step two', why: 'Why two' },
    ];

    assert.equal(markTourStepComplete(state, 's1'), true);
    assert.equal(markTourStepComplete(state, 's1'), false);

    const expanded = renderGuidedTourBar('Tour Title', steps, state);
    assert.ok(expanded.includes('1/2 Complete'));
    assert.ok(expanded.includes('Next: Step two'));

    state.dismissed = true;
    const collapsed = renderGuidedTourBar('Tour Title', steps, state);
    assert.ok(collapsed.includes('Show Guided Tour (1/2 complete)'));
  });
});
