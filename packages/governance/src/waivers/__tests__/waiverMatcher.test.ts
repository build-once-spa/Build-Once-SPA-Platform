import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WaiverEntry, WaiverRegistryResult } from '#waivers/types.ts';
import { filterSuppressedFindings, formatWaiverRegistrySummary, isWaiverMatchingTarget } from '#waivers/waiverMatcher.ts';

const SAMPLE_WAIVER: WaiverEntry = {
  ruleId: 'RFC-001-MODULARITY-CEILING',
  scope: 'packages/legacy/src/**',
  owner: '@alice',
  reason: 'Scheduled decomposition',
  issueUrl: 'https://github.com/org/repo/issues/42',
  expiresAt: '2026-08-01T00:00:00Z',
};

describe('waiverMatcher', () => {
  it('matches exact ruleId and glob scope while leaving out-of-scope files untouched', () => {
    assert.equal(isWaiverMatchingTarget(SAMPLE_WAIVER, ['RFC-001-MODULARITY-CEILING'], 'packages/legacy/src/foo.ts'), true);
    assert.equal(isWaiverMatchingTarget(SAMPLE_WAIVER, ['max-loc-hard', 'RFC-001-MODULARITY-CEILING'], 'packages/legacy/src/sub/bar.ts'), true);
    assert.equal(isWaiverMatchingTarget(SAMPLE_WAIVER, ['RFC-001-MODULARITY-CEILING'], 'packages/modern/src/foo.ts'), false);
    assert.equal(isWaiverMatchingTarget(SAMPLE_WAIVER, ['RFC-001-NO-ANY'], 'packages/legacy/src/foo.ts'), false);
  });

  it('filters matching findings and formats telemetry summary', () => {
    const findings = [
      { ruleId: 'RFC-001-MODULARITY-CEILING', file: 'packages/legacy/src/a.ts' },
      { ruleId: 'RFC-001-MODULARITY-CEILING', file: 'packages/core/src/b.ts' },
    ];
    const filtered = filterSuppressedFindings(findings, [SAMPLE_WAIVER]);
    assert.equal(filtered.suppressedCount, 1);
    assert.equal(filtered.kept.length, 1);
    assert.equal(filtered.kept[0]?.file, 'packages/core/src/b.ts');

    const summary = formatWaiverRegistrySummary({
      ok: true,
      exists: true,
      waiversPath: '/tmp/.build-once/waivers.json',
      activeWaivers: [SAMPLE_WAIVER],
      expiredWaivers: [],
      errors: [],
      telemetry: {
        activeCount: 1,
        expiredCount: 0,
        errorCount: 0,
        nearestExpiry: SAMPLE_WAIVER.expiresAt,
        owners: ['@alice'],
      },
    } satisfies WaiverRegistryResult);
    assert.match(summary, /PASS waivers: active=1, expired=0, errors=0/);
    assert.match(summary, /@alice/);
  });
});
