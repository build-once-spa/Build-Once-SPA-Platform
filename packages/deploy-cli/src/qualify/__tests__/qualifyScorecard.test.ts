import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatQualifyMarkdown } from '../qualifyScorecard.ts';
import { DEFAULT_QUALIFY_THRESHOLDS } from '../qualifyDefaults.ts';
import type { QualifyReport } from '../types.ts';

describe('formatQualifyMarkdown', () => {
  it('renders PASS/FAIL header, SHA check, purity summary, and violation details', () => {
    const report: QualifyReport = {
      ok: false,
      url: 'https://example.test',
      timestamp: '2026-12-31T00:00:00.000Z',
      shaCheck: {
        ok: true,
        expected: 'abc1234',
        actual: 'abc1234',
        detail: 'Manifest SHA matches abc1234',
      },
      artifactPurity: {
        ok: false,
        distDir: '/tmp/dist',
        scannedFiles: 3,
        findings: [{
          file: 'mockServiceWorker.js',
          kind: 'forbidden-file',
          detail: 'Forbidden mockServiceWorker.js',
        }],
      },
      routes: [
        {
          route: '/',
          viewport: 'desktop-dark',
          ok: false,
          metrics: {
            hasMainLandmark: true,
            hasSkipLink: false,
            hasActiveNavOrLiveRegion: true,
            unlabeledInteractiveCount: 0,
            focusTrapCount: 0,
            undersizedTargetCount: 0,
            bodyFontPx: 16,
            proseOutOfBoundsCount: 0,
            horizontalOverflowPx: 0,
            cls: 0.02,
            footerJumpPx: 0,
            emptyOverlayViolations: 0,
            inputFeedbackMs: 18,
            routeTransitionMs: 210,
            consoleErrorCount: 0,
            pageErrorCount: 0,
            httpErrorCount: 0,
            missingStates: [],
          },
          violations: [{
            category: 'usability',
            code: 'missing-skip-link',
            detail: 'Missing skip-to-content anchor link.',
          }],
        },
      ],
      totalViolations: 2,
      thresholds: DEFAULT_QUALIFY_THRESHOLDS,
    };

    const md = formatQualifyMarkdown(report);
    assert.ok(md.includes('# Release Qualification Scorecard — FAIL'));
    assert.ok(md.includes('**Version SHA Check:** PASS'));
    assert.ok(md.includes('**Artifact Purity (3 files):** FAIL (1 finding(s))'));
    assert.ok(md.includes('| / | desktop-dark | FAIL | 0.020 | 0px | 210ms | 18ms | 1 |'));
    assert.ok(md.includes('[usability/missing-skip-link]'));
  });
});
