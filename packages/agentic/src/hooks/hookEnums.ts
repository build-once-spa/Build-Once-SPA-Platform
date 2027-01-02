/** Closed-world severity levels attached to an individual hook finding. */
export const HOOK_FINDING_SEVERITY = /*#__PURE__*/ Object.freeze({
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
} as const);

/** Severity level attached to an individual hook finding. */
export type HookFindingSeverity = (typeof HOOK_FINDING_SEVERITY)[keyof typeof HOOK_FINDING_SEVERITY];

const HOOK_FINDING_SEVERITY_VALUES: ReadonlySet<string> = new Set(Object.values(HOOK_FINDING_SEVERITY));

/** Runtime type guard for `HookFindingSeverity`. */
export const isHookFindingSeverity = (value: unknown): value is HookFindingSeverity =>
  typeof value === 'string' && HOOK_FINDING_SEVERITY_VALUES.has(value);
