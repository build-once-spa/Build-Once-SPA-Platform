import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchCliCommand } from '#deploy-cli/router/cliRouter';
import { DEFAULT_QUALIFY_THRESHOLDS } from '../qualifyDefaults.ts';
import type { QualifyOptions, QualifyReport } from '../types.ts';

const makeReport = (ok: boolean): QualifyReport => ({
  ok,
  url: 'https://app.example.test',
  timestamp: '2026-12-31T00:00:00.000Z',
  routes: [
    {
      route: '/',
      viewport: 'desktop-dark',
      ok,
      metrics: {
        hasMainLandmark: true,
        hasSkipLink: ok,
        hasActiveNavOrLiveRegion: true,
        unlabeledInteractiveCount: 0,
        focusTrapCount: 0,
        undersizedTargetCount: 0,
        bodyFontPx: 16,
        proseOutOfBoundsCount: 0,
        horizontalOverflowPx: 0,
        cls: 0,
        footerJumpPx: 0,
        emptyOverlayViolations: 0,
        inputFeedbackMs: 12,
        routeTransitionMs: 180,
        consoleErrorCount: 0,
        pageErrorCount: 0,
        httpErrorCount: 0,
        missingStates: [],
      },
      violations: ok ? [] : [{
        category: 'usability',
        code: 'missing-skip-link',
        detail: 'Missing skip link.',
      }],
    },
  ],
  totalViolations: ok ? 0 : 1,
  thresholds: DEFAULT_QUALIFY_THRESHOLDS,
});

describe('qualifyController', () => {
  it('returns exitCode 2 on missing or invalid flags', async () => {
    const missingUrl = await dispatchCliCommand(['qualify']);
    assert.equal(missingUrl.exitCode, 2);
    assert.equal(missingUrl.statusCode, 400);

    const badUrl = await dispatchCliCommand(['qualify', '--url', 'not-a-url']);
    assert.equal(badUrl.exitCode, 2);

    const badVp = await dispatchCliCommand([
      'qualify',
      '--url',
      'https://example.test',
      '--viewports',
      'invalid-vp',
    ]);
    assert.equal(badVp.exitCode, 2);

    const badTimeout = await dispatchCliCommand([
      'qualify',
      '--url',
      'https://example.test',
      '--timeout-ms',
      '50',
    ]);
    assert.equal(badTimeout.exitCode, 2);
  });

  it('returns exitCode 0 on pass, writes --markdown-out, and respects --json', async () => {
    const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'qualify-ctrl-'));
    const mdOut = path.join(tmpDir, 'scorecard.md');
    let captured: QualifyOptions | undefined;

    try {
      const res = await dispatchCliCommand(
        [
          'qualify',
          '--url', 'https://app.example.test',
          '--routes', '/,/browse',
          '--viewports', 'desktop-dark,mobile',
          '--dist-dir', 'dist',
          '--expected-sha', 'deadbeef',
          '--allow-mocks', 'msw,faker',
          '--markdown-out', mdOut,
        ],
        {
          cwd: tmpDir,
          serviceOverrides: {
            runQualify: async (opts) => {
              captured = opts;
              return makeReport(true);
            },
          },
        },
      );

      assert.equal(res.exitCode, 0);
      assert.equal(res.ok, true);
      assert.ok(typeof res.rawText === 'string' && res.rawText.includes('PASS'));
      assert.deepEqual(captured?.routes, ['/', '/browse']);
      assert.deepEqual(captured?.viewports, ['desktop-dark', 'mobile']);
      assert.equal(captured?.expectedSha, 'deadbeef');
      assert.deepEqual(captured?.allowMockPatterns, ['msw', 'faker']);

      const written = await fsp.readFile(mdOut, 'utf8');
      assert.ok(written.includes('# Release Qualification Scorecard — PASS'));

      const jsonRes = await dispatchCliCommand(
        ['qualify', '--url', 'https://app.example.test', '--json'],
        { serviceOverrides: { runQualify: async () => makeReport(true) } },
      );
      assert.equal(jsonRes.exitCode, 0);
      assert.equal(jsonRes.rawText, undefined);
    } finally {
      await fsp.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('returns exitCode 1 when qualification violations are found', async () => {
    const res = await dispatchCliCommand(
      ['qualify', '--url', 'https://app.example.test'],
      { serviceOverrides: { runQualify: async () => makeReport(false) } },
    );

    assert.equal(res.exitCode, 1);
    assert.equal(res.ok, false);
    assert.equal(res.statusCode, 422);
  });
});
