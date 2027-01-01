import { createEnumGuard } from '@build-once-spa/contracts/enums';
import type { SecretLeakReason } from './types.ts';

/** Frozen runtime enum-object for secret-leak diagnostic reason codes. */
export const SECRET_LEAK_REASON = /*#__PURE__*/ Object.freeze({
  SECRET_KEY_NAME: 'secret-key-name',
  SECRET_VALUE_PATTERN: 'secret-value-pattern',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `SecretLeakReason`. */
export const isSecretLeakReason: (value: unknown) => value is SecretLeakReason =
  createEnumGuard(SECRET_LEAK_REASON);
