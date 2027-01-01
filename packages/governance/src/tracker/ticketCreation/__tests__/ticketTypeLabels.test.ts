import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTicketTypeLabel, TICKET_TYPE_LABEL } from '../ticketTypeLabels.ts';

describe('ticketCreation/ticketTypeLabels', () => {
  it('freezes type:* labels and validates via isTicketTypeLabel', () => {
    assert.equal(Object.isFrozen(TICKET_TYPE_LABEL), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.EPIC), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.STORY), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.TASK), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.BUG), true);
    assert.equal(isTicketTypeLabel('type:unknown'), false);
    assert.equal(isTicketTypeLabel(null), false);
  });
});
