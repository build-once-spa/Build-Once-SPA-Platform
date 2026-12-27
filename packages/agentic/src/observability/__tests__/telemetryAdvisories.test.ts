import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateTelemetryAdvisories } from '../telemetryAdvisories.ts';
import type { SessionTelemetryRecord } from '../types.ts';

const baseRecord: SessionTelemetryRecord = {
  sessionId: 's1',
  timestamp: '2026-12-01T00:00:00.000Z',
  repo: 'org/repo',
  taskClass: 'docs-only',
  toolId: 'agy',
  modelId: 'm1',
  costClass: 'C2',
  toolsUsed: ['read_file'],
  filesTouchedCount: 1,
  commandsRunCount: 1,
  gateOutcomes: { lint: 'pass' },
  handbackCount: 3,
};

describe('agentic observability telemetryAdvisories', () => {
  it('flags low quota, mechanical C2 overburn, and high handback rework', () => {
    const advisories = evaluateTelemetryAdvisories([baseRecord, { ...baseRecord, sessionId: 's2' }], {
      agyRemainingPct: 15,
    });
    const codes = advisories.map((a) => a.code);
    assert.ok(codes.includes('LOW_SUBSCRIPTION_QUOTA'));
    assert.ok(codes.includes('MECHANICAL_C2_OVERBURN'));
    assert.ok(codes.includes('HIGH_HANDBACK_REWORK'));
  });
});
