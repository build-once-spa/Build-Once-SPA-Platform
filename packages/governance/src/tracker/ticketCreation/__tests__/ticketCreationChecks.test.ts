import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTicketBoardFields, checkTicketLabels } from '../ticketCreationChecks.ts';
import type { TicketCreationFinding } from '../types.ts';

test('checkTicketLabels and checkTicketBoardFields report missing metadata', () => {
  const findings: TicketCreationFinding[] = [];
  checkTicketLabels(['type:feat'], {
    type: 'type:',
    priority: 'priority:',
    effort: 'effort:',
    track: 'track:',
  }, ['type', 'priority'], findings);
  assert.equal(findings[0]?.code, 'MISSING_LABEL_PRIORITY');

  const boardFindings: TicketCreationFinding[] = [];
  assert.equal(checkTicketBoardFields(undefined, 'Backlog', 2, boardFindings), undefined);
  assert.equal(boardFindings[0]?.code, 'MISSING_BOARD_FIELDS');
});
