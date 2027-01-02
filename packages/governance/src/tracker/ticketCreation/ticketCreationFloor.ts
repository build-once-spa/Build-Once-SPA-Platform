import { createEnumGuard } from '@build-once-spa/contracts/enums';

/** Closed-world enforcement floors for ticket-creation field and project-membership validation. */
export const TICKET_CREATION_FLOOR = /*#__PURE__*/ Object.freeze({
  ALL: 'all',
  STANDARD: 'standard',
  MINIMAL: 'minimal',
  OFF: 'off',
} as const);

/** Runtime type guard for `TicketCreationFloor`. */
export const isTicketCreationFloor: (
  value: unknown,
) => value is (typeof TICKET_CREATION_FLOOR)[keyof typeof TICKET_CREATION_FLOOR] =
  createEnumGuard(TICKET_CREATION_FLOOR);
