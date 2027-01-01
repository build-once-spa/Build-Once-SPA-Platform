/** Closed-world `type:*` issue classification labels evaluated by ticket-creation policy. */
export const TICKET_TYPE_LABEL = /*#__PURE__*/ Object.freeze({
  EPIC: 'type:epic',
  STORY: 'type:story',
  TASK: 'type:task',
  BUG: 'type:bug',
} as const);

/** Closed-world `type:*` issue classification label. */
export type TicketTypeLabel = (typeof TICKET_TYPE_LABEL)[keyof typeof TICKET_TYPE_LABEL];

const TICKET_TYPE_LABEL_VALUES: ReadonlySet<string> = new Set(Object.values(TICKET_TYPE_LABEL));

/** Runtime type guard for `TicketTypeLabel`. */
export const isTicketTypeLabel = (value: unknown): value is TicketTypeLabel =>
  typeof value === 'string' && TICKET_TYPE_LABEL_VALUES.has(value);
