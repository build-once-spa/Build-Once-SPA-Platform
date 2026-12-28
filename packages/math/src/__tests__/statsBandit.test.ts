import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { selectUcb1Index, ucb1Score } from '@build-once-spa/math/stats';

describe('@build-once-spa/math/statsBandit', () => {
  it('scores and selects UCB1 bandit arms cleanly', () => {
    assert.equal(ucb1Score(0, 0, 10), Infinity);
    assert.ok(ucb1Score(8, 10, 20) > ucb1Score(2, 10, 20));
    assert.equal(selectUcb1Index([]), -1);
    assert.equal(selectUcb1Index([{ rewards: 5, impressions: 10 }, { rewards: 0, impressions: 0 }]), 1);
    assert.equal(selectUcb1Index([{ rewards: 2, impressions: 10 }, { rewards: 8, impressions: 10 }]), 1);
  });
});
