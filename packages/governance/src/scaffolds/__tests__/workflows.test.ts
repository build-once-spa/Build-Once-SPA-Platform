import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderMergeGateWorkflow, renderTicketSyncWorkflow } from '../workflows.ts';

describe('scaffolds/workflows', () => {
  it('renders merge-gate and ticket-sync workflows honoring runInstall and job toggles', () => {
    const mergeYaml = renderMergeGateWorkflow({
      runInstall: true,
      requireTicket: true,
      runPrGate: true,
    });
    assert.match(mergeYaml, /^name: PR Gate$/m);
    assert.match(mergeYaml, /merge-gate:\n    name: Checks/);
    assert.match(mergeYaml, /gov-cli: npm exec --no -- build-once-gov/);
    assert.match(mergeYaml, /run-pr-gate: false/);
    assert.match(mergeYaml, /require-ticket: true/);
    assert.match(mergeYaml, /types: \[opened, synchronize, reopened, ready_for_review\]/);

    const syncYaml = renderTicketSyncWorkflow({ includeParentRollup: false, includePrDelivery: true });
    assert.match(syncYaml, /^name: Tickets$/m);
    assert.equal(syncYaml.includes('rollup:'), false);
    assert.match(syncYaml, /pr-delivery:\n    name: PR Delivery/);
    assert.match(syncYaml, /types: \[opened, synchronize, reopened, edited, closed\]/);
  });
});
