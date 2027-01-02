import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTicketCreationFloor, TICKET_CREATION_FLOOR } from '../ticketCreationFloor.ts';

describe('ticketCreationFloor', () => {
  it('exposes frozen closed-world floor values', () => {
    assert.equal(Object.isFrozen(TICKET_CREATION_FLOOR), true);
    assert.deepEqual(Object.values(TICKET_CREATION_FLOOR), ['all', 'standard', 'minimal', 'off']);
  });

  it('validates TicketCreationFloor strings via isTicketCreationFloor', () => {
    for (const floor of Object.values(TICKET_CREATION_FLOOR)) {
      assert.equal(isTicketCreationFloor(floor), true);
    }
    assert.equal(isTicketCreationFloor('strict'), false);
    assert.equal(isTicketCreationFloor(undefined), false);
    assert.equal(isTicketCreationFloor(42), false);
  });
});
