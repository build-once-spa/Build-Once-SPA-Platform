import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TelemetryValidationError,
  assertSafeTelemetryString,
  buildSessionTelemetryRecord,
  normalizeTelemetryCostClass,
} from '../telemetryValidator.ts';

describe('agentic observability telemetryValidator', () => {
  it('normalizes cost classes and blocks secrets, PII, and multi-line prompts', () => {
    assert.equal(normalizeTelemetryCostClass('C0_LOCAL_FREE'), 'C0');
    assert.equal(normalizeTelemetryCostClass('invalid'), null);
    assert.equal(assertSafeTelemetryString('repo', ' org/repo '), 'org/repo');

    assert.throws(
      () => assertSafeTelemetryString('repo', 'user@example.com'),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'SECRET_OR_PII_DETECTED',
    );
    assert.throws(
      () => assertSafeTelemetryString('repo', 'line1\nline2'),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'RAW_PROMPT_OR_SNIPPET_DETECTED',
    );
  });

  it('builds validated telemetry records with deterministic clock and ID factory', () => {
    const record = buildSessionTelemetryRecord(
      {
        repo: 'org/repo',
        taskClass: 'read-only-audit',
        toolId: 'freebuff',
        modelId: 'm1',
        costClass: 'C1',
        filesTouchedCount: 0,
        commandsRunCount: 2,
        gateOutcomes: { typecheck: 'pass' },
        handbackCount: 0,
      },
      { now: () => new Date('2026-12-01T00:00:00.000Z'), idFactory: () => 'fixed-id' },
    );
    assert.equal(record.sessionId, 'fixed-id');
    assert.equal(record.estimatedUsd, 0);
  });
});
