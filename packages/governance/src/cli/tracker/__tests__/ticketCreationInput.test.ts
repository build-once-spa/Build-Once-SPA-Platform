import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildTicketInputFromFlags, loadTicketInputFromFile } from '../ticketCreationInput.ts';

describe('cli/tracker/ticketCreationInput', () => {
  it('loads structured ticket fields from JSON and builds input from CLI flags', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-tci-'));
    try {
      const jsonPath = path.join(tmpDir, 'input.json');
      fs.writeFileSync(jsonPath, JSON.stringify({
        repo: 'bbcawodu/portfolio',
        title: 'Task',
        body: 'Body',
        labels: ['type:task'],
        repoCount: 3,
        acceptanceCriteriaCount: 9,
        phaseCount: 2,
        childIssueCount: 0,
      }));
      const loaded = loadTicketInputFromFile(jsonPath);
      assert.notEqual(typeof loaded, 'string');
      if (typeof loaded !== 'string') {
        assert.equal(loaded.repoCount, 3);
        assert.equal(loaded.acceptanceCriteriaCount, 9);
        assert.equal(loaded.phaseCount, 2);
      }

      const fromFlags = buildTicketInputFromFlags(
        {
          title: 'T',
          body: 'B',
          labels: 'type:task,priority:p1',
          'effort-points': '3',
          roi: '6',
        },
        tmpDir,
        'bbcawodu/portfolio',
      );
      assert.equal(fromFlags.boardFields?.effortPoints, 3);
      assert.equal(fromFlags.boardFields?.roi, 6);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
