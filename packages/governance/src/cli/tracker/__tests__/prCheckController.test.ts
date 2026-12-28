import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { buildTrackerAdapter, handleCheckPr } from '../prCheckController.ts';

describe('prCheckController', () => {
  it('evaluates inline PR metadata with compact formatting and delegates tracker lookup when adapter injected', async () => {
    const adapter = buildTrackerAdapter(
      { command: 'check-pr', flags: {}, cwd: '.', services: createGovernanceServices() },
      DEFAULT_GOVERNANCE_CONFIG.ticketSync,
    );
    assert.ok(adapter);

    const failRes = await handleCheckPr({
      command: 'check-pr',
      flags: { title: 'bad', body: 'none', compact: true },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(failRes.statusCode, 422);
    assert.match(failRes.rawText ?? '', /^FAIL check-pr:/);

    const passRes = await handleCheckPr({
      command: 'check-pr',
      flags: { 'no-ticket-required': true, compact: true },
      cwd: '.',
      services: createGovernanceServices({
        evaluatePullRequest: () => ({
          ok: true,
          ticketExemptReason: null,
          detectedTicketRefs: [],
          countedDiffLines: 0,
          findings: [],
        }),
      }),
    });
    assert.equal(passRes.ok, true);
  });
});
