import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSessionTelemetryInput } from '../telemetryParser.ts';
import { TelemetryValidationError } from '../telemetryValidator.ts';

describe('agentic observability telemetryParser', () => {
  it('parses valid JSON lines and rejects invalid taskClass, costClass, or gate status', () => {
    const parsed = parseSessionTelemetryInput(JSON.stringify({
      repo: 'org/repo',
      taskClass: 'docs-only',
      toolId: 'agy',
      modelId: 'm1',
      costClass: 'C1_HOSTED_FREE',
      filesTouchedCount: 1,
      commandsRunCount: 1,
      gateOutcomes: { lint: 'pass' },
      handbackCount: 0,
      tokenEvidence: 'measured',
    }));
    assert.equal(parsed.costClass, 'C1');
    assert.equal(parsed.tokenEvidence, 'measured');

    assert.throws(() => parseSessionTelemetryInput('[]'), TelemetryValidationError);
    assert.throws(() => parseSessionTelemetryInput(JSON.stringify({ taskClass: 'bad' })), TelemetryValidationError);
    assert.throws(
      () => parseSessionTelemetryInput(JSON.stringify({ taskClass: 'docs-only', costClass: 'C9' })),
      TelemetryValidationError,
    );
  });
});
