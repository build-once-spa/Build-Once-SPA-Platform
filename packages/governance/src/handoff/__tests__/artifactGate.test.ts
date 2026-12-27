import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HANDOFF_ARTIFACT_TEMPLATE, validateHandoffArtifacts } from '../artifactGate.ts';

describe('validateHandoffArtifacts', () => {
  it('supports merge-queue-only, provenance-only, and combined checks', () => {
    const validDoc = [
      '### Merge Queue',
      '1. [PR #1](https://github.com/acme/a/pull/1) — platform must land before downstream consumer packages.',
      '2. [PR #2](https://github.com/acme/b/pull/2) — depends on PR #1 release artifact.',
      '- **Prerequisites:** CI green and exact-SHA build artifacts published.',
      '- **Stop conditions:** Halt if downstream typecheck or integration fails.',
      '- **Post-step verification:** Verify live preview after merge and re-run smoke checks.',
      '- **Plan-only:** Queue is plan-only and requires fresh human approval for every Zone 1 action.',
      '',
      '**Commands/Method:** `npm test` — source: workspace unit suites; computed from exit status.',
      '**Progress/Checkpoints:**',
      '- Checkpoint 1: ran build and unit tests cleanly.',
      '- Completion end-state: all checks green and ready for review.',
    ].join('\n');

    const allRes = validateHandoffArtifacts(validDoc);
    assert.equal(allRes.ok, true);
    assert.equal(allRes.checks.mergeQueue, 'pass');
    assert.equal(allRes.checks.provenance, 'pass');
    assert.equal(allRes.targets.length, 2);

    const queueOnly = validateHandoffArtifacts('No ordered merge queue required — single isolated doc change.', { require: 'merge-queue' });
    assert.equal(queueOnly.ok, true);
    assert.equal(queueOnly.checks.provenance, 'skipped');

    const templateRes = validateHandoffArtifacts(HANDOFF_ARTIFACT_TEMPLATE, { require: 'provenance' });
    assert.equal(templateRes.checks.mergeQueue, 'skipped');
  });
});
