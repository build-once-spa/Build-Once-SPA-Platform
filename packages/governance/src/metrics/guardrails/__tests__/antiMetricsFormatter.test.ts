import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_ANTI_METRICS_CONFIG } from '../antiMetricsConfig.ts';
import { formatAntiMetricsReportMarkdown } from '../antiMetricsFormatter.ts';
import { ANTI_METRICS_VIOLATION_CODE } from '../antiMetricsRegistries.ts';
import { ANTI_METRICS_SCHEMA_VERSION } from '../antiMetricsScopeRegistries.ts';

describe('antiMetricsFormatter', () => {
  it('formats PASS, DISABLED, and FAIL markdown reports deterministically', () => {
    const passMd = formatAntiMetricsReportMarkdown({
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      ok: true,
      enabled: true,
      scope: 'demo',
      config: DEFAULT_ANTI_METRICS_CONFIG,
      checkedCounts: { legacyAssessments: 1, collaborationSignals: 0, levelCandidates: 1 },
      violations: [],
    });
    assert.match(passMd, /PASS/);

    const disabledMd = formatAntiMetricsReportMarkdown({
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      ok: true,
      enabled: false,
      scope: 'demo',
      config: { ...DEFAULT_ANTI_METRICS_CONFIG, enabled: false },
      checkedCounts: { legacyAssessments: 0, collaborationSignals: 0, levelCandidates: 0 },
      violations: [],
    });
    assert.match(disabledMd, /DISABLED/);

    const failMd = formatAntiMetricsReportMarkdown({
      schemaVersion: ANTI_METRICS_SCHEMA_VERSION,
      ok: false,
      enabled: true,
      scope: 'demo',
      config: DEFAULT_ANTI_METRICS_CONFIG,
      checkedCounts: { legacyAssessments: 1, collaborationSignals: 0, levelCandidates: 0 },
      violations: [{
        code: ANTI_METRICS_VIOLATION_CODE.WHOLE_FILE_LEGACY_PENALTY,
        subject: 'src/a.ts',
        message: 'Penalty applied',
        remediation: 'Use changed-lines',
      }],
    });
    assert.match(failMd, /FAIL/);
    assert.match(failMd, /WHOLE_FILE_LEGACY_PENALTY/);
  });
});
