import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_COVERAGE_THRESHOLDS,
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_RFC_DOC_URLS,
  DEFAULT_RFC_SOURCE_CONFIG,
} from '../governanceDefaults.ts';

describe('governanceDefaults', () => {
  it('aligns RFC doc URLs and thresholds with DEFAULT_GOVERNANCE_CONFIG', () => {
    assert.ok(DEFAULT_RFC_DOC_URLS.polyglotTyping.includes(DEFAULT_RFC_SOURCE_CONFIG.repo));
    assert.ok(DEFAULT_RFC_DOC_URLS.rfc005ProductSpec.includes(DEFAULT_RFC_SOURCE_CONFIG.repo));
    assert.equal(DEFAULT_GOVERNANCE_CONFIG.coverage.minLines, DEFAULT_COVERAGE_THRESHOLDS.minLines);
    assert.equal(DEFAULT_GOVERNANCE_CONFIG.rfcScore.rfcRepo, DEFAULT_RFC_SOURCE_CONFIG.repo);
    assert.equal(DEFAULT_GOVERNANCE_CONFIG.aiContext.budgets.alwaysLoadedBytes, 16384);
  });
});
