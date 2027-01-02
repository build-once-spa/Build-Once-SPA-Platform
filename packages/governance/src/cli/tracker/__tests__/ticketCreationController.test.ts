import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleTicketCreateValidate } from '../ticketCreationController.ts';

describe('cli/tracker/ticketCreationController', () => {
  it('validates inline flags and JSON --input files with clean 200/400/422 responses', async () => {
    const badFloor = await handleTicketCreateValidate({
      command: 'ticket-create-validate',
      flags: { floor: 'bogus' },
      cwd: process.cwd(),
      services: createGovernanceServices(),
    });
    assert.equal(badFloor.statusCode, 400);

    const missingRepo = await handleTicketCreateValidate({
      command: 'ticket-create-validate',
      flags: {},
      cwd: process.cwd(),
      services: createGovernanceServices(),
    });
    assert.equal(missingRepo.statusCode, 400);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-tc-'));
    try {
      const jsonPath = path.join(tmpDir, 'ticket.json');
      fs.writeFileSync(jsonPath, JSON.stringify({
        repo: 'bbcawodu/portfolio',
        title: 'feat(site): add case study',
        body: '## Summary\nDetails\n\n## Acceptance Criteria\nDone\n\n## Verification\nTested',
        labels: ['type:feature', 'priority:p1', 'effort:s', 'track:portfolio'],
        projectIds: ['PVT_kwHOAPuoJM4BwLXn'],
        boardFields: {
          status: 'Backlog',
          priority: 'P1',
          roadmapTrack: 'Portfolio',
          effort: 'S',
          roi: 8,
          effortPoints: 2,
        },
      }));

      const pass = await handleTicketCreateValidate({
        command: 'ticket-create-validate',
        flags: { input: jsonPath },
        cwd: tmpDir,
        services: createGovernanceServices(),
      });
      assert.equal(pass.ok, true);
      assert.equal(pass.statusCode, 200);

      const fail = await handleTicketCreateValidate({
        command: 'ticket-create-validate',
        flags: {
          repo: 'bbcawodu/portfolio',
          title: 'missing stuff',
          body: 'short',
          labels: 'type:bug',
        },
        cwd: tmpDir,
        services: createGovernanceServices(),
      });
      assert.equal(fail.ok, false);
      assert.equal(fail.statusCode, 422);

      const badSoftCapMode = await handleTicketCreateValidate({
        command: 'ticket-create-validate',
        flags: { repo: 'bbcawodu/portfolio', 'soft-cap-mode': 'invalid' },
        cwd: tmpDir,
        services: createGovernanceServices(),
      });
      assert.equal(badSoftCapMode.statusCode, 400);

      const softCapEnforce = await handleTicketCreateValidate({
        command: 'ticket-create-validate',
        flags: {
          repo: 'bbcawodu/portfolio',
          title: 'feat(site): oversized task',
          body: '## Summary\nDetails\n\n## Acceptance Criteria\nDone\n\n## Verification\nTested',
          labels: 'type:task,priority:p1,effort:m,track:portfolio',
          'project-ids': 'PVT_kwHOAPuoJM4BwLXn',
          status: 'Backlog',
          priority: 'P1',
          track: 'Portfolio',
          effort: 'M',
          roi: '8',
          'effort-points': '3',
          'soft-cap-mode': 'enforce',
          'story-max-points': '2',
          'story-max-repos': '3',
          'epic-max-points': '5',
          'epic-max-repos': '5',
        },
        cwd: tmpDir,
        services: createGovernanceServices(),
      });
      assert.equal(softCapEnforce.ok, false);
      assert.equal(softCapEnforce.statusCode, 422);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
