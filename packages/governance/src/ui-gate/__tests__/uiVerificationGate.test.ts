import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runFourTierUiVerificationGate as runFromSubpath } from '@build-once-spa/governance/ui-gate';
import { buildMediaEmulationParams } from '../index.ts';
import type { FourTierUiGateRunner, FourTierUiGateSpec } from '../types.ts';
import { formatFourTierUiGateMarkdown, runFourTierUiVerificationGate } from '../uiVerificationGate.ts';

function createSampleSpec(): FourTierUiGateSpec {
  return {
    schemaVersion: '1.0',
    targetUrl: 'https://preview.example.com',
    tier1: [{
      id: 'home-nav',
      route: '/',
      expectSelector: 'app-nav',
      expectText: 'Home',
    }],
    tier2: {
      minWidthPx: 320,
      zeroValue: 0,
      minMax: [0, 100],
      prefersReducedMotion: 'reduce',
      forcedColors: 'active',
      prefersColorScheme: 'light',
    },
    tier3Matrix: [
      {
        id: 'tv-slider-light',
        fromState: 'tv-720p',
        action: 'slider-drag+light-mode',
        toState: 'shadow-dom-border',
        expectSelector: 'ui-slider',
      },
    ],
    tier4Drags: [{
      id: 'seek-drag',
      selector: 'ui-slider',
      startX: 40,
      startY: 20,
      endX: 240,
      endY: 20,
      steps: 5,
      expectedMinValue: 50,
      expectedMaxValue: 100,
    }],
    tier4Contrast: [
      {
        id: 'light-shadow',
        mode: 'light',
        selector: 'ui-card::part(title)',
        foreground: '#0f172a',
        background: '#ffffff',
      },
      {
        id: 'dark-shadow',
        mode: 'dark',
        selector: 'ui-card::part(border)',
        foreground: '#94a3b8',
        background: '#0b0c10',
        isLargeOrUi: true,
      },
    ],
  };
}

function createPassingRunner(): FourTierUiGateRunner {
  return {
    runTier1: async (c) => ({ ok: true, detail: `matched ${c.expectSelector}` }),
    runTier2Boundary: async (b, media) => ({ ok: media.features.length === 3 && b.minWidthPx === 320, detail: '320px/0/minMax/a11y ok' }),
    runTier3Transition: async (s) => ({ ok: true, detail: `${s.fromState} -> ${s.toState}` }),
    runTier4Drag: async (_d, events) => ({
      ok: events.length === 7,
      observedValue: 75,
      detail: 'dragged to 75',
    }),
    sampleTier4Contrast: async (s) => ({ foreground: s.foreground, background: s.background }),
  };
}

describe('ui-gate/uiVerificationGate', () => {
  it('passes all 4 tiers, resolves ./ui-gate export, and formats deterministic Markdown', async () => {
    assert.equal(typeof runFromSubpath, 'function');
    const subpathReport = await runFromSubpath(createSampleSpec(), createPassingRunner());
    assert.equal(subpathReport.ok, true);
    const report = await runFourTierUiVerificationGate(createSampleSpec(), createPassingRunner());
    assert.equal(report.ok, true);
    assert.equal(report.exitCode, 0);
    assert.deepEqual(report.errorCodes, []);
    assert.deepEqual(report.summary, { total: 6, passed: 6, failed: 0 });

    const md = formatFourTierUiGateMarkdown(report);
    assert.match(md, /4-Tier UI Verification Gate: PASS \(exit 0\)/);
    assert.match(md, /\| Tier 4 \| `seek-drag` \| PASS \| - \|/);
    assert.equal(formatFourTierUiGateMarkdown(report), md);
  });

  it('rejects malformed specs and boundary violations with structured exitCode 1', async () => {
    const invalidReport = await runFourTierUiVerificationGate(
      { ...createSampleSpec(), targetUrl: 'ftp://bad.example.com' },
      createPassingRunner(),
    );
    assert.equal(invalidReport.ok, false);
    assert.equal(invalidReport.exitCode, 1);
    assert.deepEqual(invalidReport.errorCodes, ['INVALID_SPEC']);

    const badSchema = { ...createSampleSpec() };
    Reflect.set(badSchema, 'schemaVersion', '2.0');
    assert.deepEqual((await runFourTierUiVerificationGate(badSchema, createPassingRunner())).errorCodes, ['INVALID_SPEC']);
    assert.deepEqual((await runFourTierUiVerificationGate({ ...createSampleSpec(), tier1: [] }, createPassingRunner())).errorCodes, ['INVALID_SPEC']);

    const base = createSampleSpec();
    const badWidthReport = await runFourTierUiVerificationGate({ ...base, tier2: { ...base.tier2, minWidthPx: 280 } }, createPassingRunner());
    assert.equal(badWidthReport.ok, false);
    assert.ok(badWidthReport.errorCodes.includes('TIER2_BOUNDARY_FAILED'));

    const badZeroReport = await runFourTierUiVerificationGate({ ...base, tier2: { ...base.tier2, zeroValue: 1 } }, createPassingRunner());
    assert.ok(badZeroReport.errorCodes.includes('TIER2_BOUNDARY_FAILED'));

    const badMinMaxReport = await runFourTierUiVerificationGate({ ...base, tier2: { ...base.tier2, minMax: [100, 10] } }, createPassingRunner());
    assert.ok(badMinMaxReport.errorCodes.includes('TIER2_BOUNDARY_FAILED'));
  });

  it('reports failures across Tier 1, Tier 3, Tier 4 drag bounds, contrast, and thrown runner errors', async () => {
    const spec = createSampleSpec();
    const failingRunner: FourTierUiGateRunner = {
      runTier1: async () => { throw new Error('DOM timeout'); },
      runTier2Boundary: async () => ({ ok: false }),
      runTier3Transition: async () => ({ ok: false, detail: 'shadow border clipped' }),
      runTier4Drag: async () => ({ ok: true, observedValue: 12 }),
      sampleTier4Contrast: async () => ({ foreground: '#9ca3af', background: '#ffffff' }),
    };

    const report = await runFourTierUiVerificationGate(spec, failingRunner);
    assert.equal(report.ok, false);
    assert.equal(report.exitCode, 1);
    assert.equal(report.summary.failed, 6);
    for (const code of [
      'RUNNER_ERROR',
      'TIER2_BOUNDARY_FAILED',
      'TIER3_MATRIX_FAILED',
      'TIER4_CDP_DRAG_FAILED',
      'TIER4_CONTRAST_FAILED',
    ] as const) {
      assert.ok(report.errorCodes.includes(code));
    }

    const md = formatFourTierUiGateMarkdown(report);
    assert.match(md, /4-Tier UI Verification Gate: FAIL \(exit 1\)/);
    assert.match(md, /TIER4_CONTRAST_FAILED/);

    const { sampleTier4Contrast: _omit, ...runnerWithoutSampler } = createPassingRunner();
    const fallbackContrast = await runFourTierUiVerificationGate(
      {
        ...spec, tier4Contrast: [{
          id: 'bad-color',
          mode: 'light',
          selector: '.x',
          foreground: 'bad',
          background: '#ffffff',
        }]
      },
      { ...runnerWithoutSampler, runTier1: async () => ({ ok: false }) },
    );
    assert.ok(fallbackContrast.errorCodes.includes('TIER1_HAPPY_PATH_FAILED'));
    assert.ok(fallbackContrast.errorCodes.includes('INVALID_COLOR_INPUT'));
    assert.equal(buildMediaEmulationParams(spec.tier2).features.length, 3);
  });
});
