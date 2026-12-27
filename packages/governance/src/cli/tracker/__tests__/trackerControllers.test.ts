import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleAuditRepoHygiene, handleAuditTicketDrift } from '../trackerControllers.ts';

describe('trackerControllers', () => {
  it('requires --repos and handles drift and repo hygiene audit results', async () => {
    const missingDrift = await handleAuditTicketDrift({
      command: 'audit-ticket-drift',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missingDrift.statusCode, 400);

    const missingHygiene = await handleAuditRepoHygiene({
      command: 'audit-repo-hygiene',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missingHygiene.statusCode, 400);

    const cleanDrift = await handleAuditTicketDrift({
      command: 'audit-ticket-drift',
      flags: { repos: 'acme/web', format: 'markdown' },
      cwd: '.',
      services: createGovernanceServices({
        auditTicketDrift: async () => ({
          ok: true,
          reposAudited: ['acme/web'],
          lookbackDays: 7,
          anomalies: [],
        }),
      }),
    });
    assert.equal(cleanDrift.ok, true);
    assert.ok(cleanDrift.rawText);
  });
});
