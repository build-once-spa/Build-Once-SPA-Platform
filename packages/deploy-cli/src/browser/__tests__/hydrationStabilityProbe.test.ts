import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildHydrationStabilityEvalExpression,
  evaluateHydrationStabilityProbe,
  probeHydrationStability,
} from '../hydrationStabilityProbe.ts';

describe('hydrationStabilityProbe', () => {
  it('passes when CLS, empty overlays, and footer jump are within thresholds', () => {
    const report = evaluateHydrationStabilityProbe({
      cls: 0.02,
      footerTopSamples: [720, 740, 725],
      overlays: [
        {
          selector: 'sbc-tour-overlay[0]',
          visible: false,
          hasContent: false,
          width: 0,
          height: 0,
        },
        {
          selector: '[role="dialog"][0]',
          visible: true,
          hasContent: true,
          width: 320,
          height: 180,
        },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.emptyOverlayViolations, 0);
    assert.equal(report.footerJumpPx, 15);
    assert.deepEqual(report.violations, []);
  });

  it('flags CLS threshold exceedance, visible empty overlays, and upward footer teleport', () => {
    const report = evaluateHydrationStabilityProbe(
      {
        cls: 0.14,
        footerTopSamples: [900, 520],
        overlays: [
          {
            selector: 'sbc-tour-overlay[0]',
            visible: true,
            hasContent: false,
            width: 400,
            height: 120,
          },
        ],
      },
      { maxCls: 0.05, maxFooterJumpPx: 100 },
    );

    assert.equal(report.ok, false);
    assert.equal(report.emptyOverlayViolations, 1);
    assert.equal(report.footerJumpPx, 380);
    assert.deepEqual(
      report.violations.map((v) => v.kind),
      ['cls-exceeded', 'empty-overlay', 'footer-teleport'],
    );
  });

  it('supports custom thresholds, eval expression builder, and async evaluate callback', async () => {
    const expr = buildHydrationStabilityEvalExpression();
    assert.ok(expr.includes('layout-shift'));
    assert.ok(expr.includes('footerTopSamples'));

    const report = await probeHydrationStability({
      maxCls: 0.1,
      maxFooterJumpPx: 50,
      evaluate: async () => ({
        cls: 0.08,
        footerTopSamples: [600, 570],
        overlays: [],
      }),
    });

    assert.equal(report.ok, true);
    assert.equal(report.footerJumpPx, 30);
  });
});
