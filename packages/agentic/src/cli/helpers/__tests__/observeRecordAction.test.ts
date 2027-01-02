import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleObserveRecordSubcommand, parseOptionalNonNegNumber } from '../observeRecordAction.ts';

describe('agentic cli helpers observeRecordAction', () => {
  it('parses non-negative numbers and records dry-run session telemetry', () => {
    assert.equal(parseOptionalNonNegNumber({}, 'usd'), undefined);
    assert.equal(parseOptionalNonNegNumber({ usd: '1.25' }, 'usd'), 1.25);
    assert.throws(() => parseOptionalNonNegNumber({ usd: '-1' }, 'usd'), /Invalid --usd/);

    const bad = handleObserveRecordSubcommand(
      {
        command: 'observe',
        flags: {},
        cwd: process.cwd(),
        services: { loadGovernanceConfig },
      },
      '.ai/telemetry/sessions.jsonl',
      false,
    );
    assert.equal(bad.statusCode, 400);

    const ok = handleObserveRecordSubcommand(
      {
        command: 'observe',
        flags: {
          repo: 'org/repo', 'task-class': 'docs-only', tool: 'codex', model: 'm1', 'cost-class': 'C0', 'dry-run': true,
        },
        cwd: process.cwd(),
        services: { loadGovernanceConfig },
      },
      '.ai/telemetry/sessions.jsonl',
      false,
    );
    assert.equal(ok.statusCode, 200);
  });
});
