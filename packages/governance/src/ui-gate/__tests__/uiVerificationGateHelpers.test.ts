import assert from 'node:assert/strict';
import test from 'node:test';
import { checkUiGateBounds, toUiGateReport } from '../uiVerificationGateHelpers.ts';

test('checkUiGateBounds and toUiGateReport summarize gate findings', () => {
  assert.equal(
    checkUiGateBounds({
      minWidthPx: 300,
      zeroValue: 0,
      minMax: [0, 10],
      prefersReducedMotion: 'no-preference',
      forcedColors: 'none',
    }),
    'minWidthPx<320',
  );
  const report = toUiGateReport('https://example.com', [{
    tier: 1,
    id: 'a',
    ok: true,
    detail: 'ok',
  }]);
  assert.equal(report.ok, true);
  assert.equal(report.summary.passed, 1);
});
