/** Supported baseline security profiles for `BuildOnceSpaConstruct`. */
export const SECURITY_PROFILE = /*#__PURE__*/ Object.freeze({
  STRICT: 'strict',
  BALANCED: 'balanced',
  RELAXED: 'relaxed',
} as const);

/** Baseline security profile identifier. */
export type SecurityProfile = (typeof SECURITY_PROFILE)[keyof typeof SECURITY_PROFILE];

const SECURITY_PROFILE_SET = new Set<string>(Object.values(SECURITY_PROFILE));

/** Type guard for `SecurityProfile`. */
export const isSecurityProfile = (value: unknown): value is SecurityProfile =>
  typeof value === 'string' && SECURITY_PROFILE_SET.has(value);

/** Stable typed error codes for `cdk-security-defaults` validation failures. */
export const SECURITY_DEFAULTS_ERROR_CODE = /*#__PURE__*/ Object.freeze({
  INVALID_POLICY_INPUT: 'INVALID_POLICY_INPUT',
  UNSAFE_HEADER_VALUE: 'UNSAFE_HEADER_VALUE',
  INVALID_CSP_DIRECTIVE: 'INVALID_CSP_DIRECTIVE',
  INVALID_HSTS_MAX_AGE: 'INVALID_HSTS_MAX_AGE',
} as const);

/** Error code union for `CdkSecurityDefaultsError`. */
export type SecurityDefaultsErrorCode =
  (typeof SECURITY_DEFAULTS_ERROR_CODE)[keyof typeof SECURITY_DEFAULTS_ERROR_CODE];

const ERROR_CODE_SET = new Set<string>(Object.values(SECURITY_DEFAULTS_ERROR_CODE));

/** Type guard for `SecurityDefaultsErrorCode`. */
export const isSecurityDefaultsErrorCode = (
  value: unknown,
): value is SecurityDefaultsErrorCode => typeof value === 'string' && ERROR_CODE_SET.has(value);

/** Descriptor metadata for a `SecurityDefaultsErrorCode` entry. */
export interface SecurityDefaultsErrorDescriptor {
  readonly code: SecurityDefaultsErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `SecurityDefaultsErrorCode`. */
export const SECURITY_DEFAULTS_ERROR_REGISTRY: Readonly<
  Record<SecurityDefaultsErrorCode, SecurityDefaultsErrorDescriptor>
> = Object.freeze({
  INVALID_POLICY_INPUT: Object.freeze({
    code: 'INVALID_POLICY_INPUT',
    message: 'Security defaults policy input is invalid.',
  }),
  UNSAFE_HEADER_VALUE: Object.freeze({
    code: 'UNSAFE_HEADER_VALUE',
    message: 'Security header value contains unsafe control characters.',
  }),
  INVALID_CSP_DIRECTIVE: Object.freeze({
    code: 'INVALID_CSP_DIRECTIVE',
    message: 'Content-Security-Policy directive configuration is invalid.',
  }),
  INVALID_HSTS_MAX_AGE: Object.freeze({
    code: 'INVALID_HSTS_MAX_AGE',
    message: 'HSTS max-age must be a positive integer.',
  }),
});
