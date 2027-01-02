import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatCompactChangeset,
  formatCompactCoverage,
  formatCompactLint,
  formatCompactPr,
  formatCompactQuality,
  formatCompactRfcScore,
} from '../compactFormatter.ts';

describe('compactFormatter', () => {
  it('renders single-line pass and delta-only failure output for all compact commands', () => {
    assert.equal(formatCompactLint({
      ok: true,
      filesScanned: 5,
      violations: [],
    }), 'PASS lint: 0 violations (5 files)');
    assert.equal(
      formatCompactLint({
        ok: true,
        filesScanned: 5,
        violations: [],
        warnings: ['w1', 'w2'],
      }),
      'PASS lint: 0 violations (5 files, 2 warning(s))',
    );
    assert.match(formatCompactLint({
      ok: false,
      filesScanned: 5,
      violations: ['a.ts:1: err'],
    }), /^FAIL lint: 1 violation\(s\)/);

    assert.match(
      formatCompactRfcScore({
        ok: true, status: 'pass', score: 100, failUnder: 85, warnUnder: 95, warnOnly: false,
        manifestVersion: 'v2.48', manifestSource: 's', manifestSourceMode: 'local',
        filesEvaluated: 2, mustFindings: 0, shouldFindings: 0, advisoryFindings: 0, breakdown: [], findings: [],
      }),
      /^PASS rfc-score: 100\/100/,
    );

    assert.equal(formatCompactChangeset({
      ok: true,
      ticketExemptReason: null,
      detectedTicketRefs: [],
      countedDiffLines: 1,
      findings: [],
    }), 'PASS check-changeset: 0 errors, 0 warn(s)');
    assert.equal(formatCompactPr({
      ok: true,
      ticketExemptReason: null,
      detectedTicketRefs: [],
      countedDiffLines: 1,
      findings: [],
    }), 'PASS check-pr: 0 errors, 0 warn(s)');
    assert.equal(formatCompactQuality({
      ok: true,
      templatePath: 'T.md',
      missingSections: [],
    }), 'PASS check-quality: T.md');
    assert.match(
      formatCompactCoverage({
        ok: false,
        testFiles: 1,
        totals: null,
        thresholds: {
          lines: 80,
          branches: 75,
          functions: 80,
        },
        failures: ['missing'],
      }),
      /FAIL coverage-gate: totals=unavailable/,
    );
  });
});
