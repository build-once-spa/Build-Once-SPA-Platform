import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatCompactRouteText,
  formatRouteText,
  parseDataClassification,
  parseFreedomFlag,
  parseQuotaPoolSnapshot,
  parseRoleTier,
} from '../routeInputParsers.ts';

describe('agentic cli helpers routeInputParsers', () => {
  it('parses role, data class, freedom flags, quota snapshots, and formats route output', () => {
    assert.equal(parseRoleTier('planner'), 'planner');
    assert.equal(parseRoleTier('bad'), null);
    assert.equal(parseDataClassification('private-repo'), 'private-repo');
    assert.equal(parseFreedomFlag('F2_OPEN_ROUTED_API'), 'F2_OPEN_ROUTED_API');
    assert.equal(parseFreedomFlag('2'), 'invalid');

    const snap = parseQuotaPoolSnapshot({ now: 1000, pools: { p1: { remainingPct: 45, remainingBudgetUsd: 5 } } });
    assert.equal(snap.pools['p1']?.remainingPct, 45);

    const emptyRoute = {
      ok: false,
      selected: null,
      fallbacks: [],
      handoffRequired: false,
      rationale: 'none',
      optimizationAdvisory: null,
      rejected: [{ targetId: 't1', code: 'QUOTA_EXHAUSTED' as const, reason: 'empty' }],
    };
    assert.match(formatRouteText(emptyRoute), /Rejected \(1\)/);
    assert.match(formatCompactRouteText(emptyRoute), /NO_TARGET rejected=1/);
  });
});
