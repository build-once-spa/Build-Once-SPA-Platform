import {
  SECURITY_DEFAULTS_ERROR_CODE,
  SECURITY_DEFAULTS_ERROR_REGISTRY,
  SECURITY_PROFILE,
} from './securityProfileEnums.ts';
import type {
  ContentSecurityPolicyDirectives,
  SecurityDefaultsErrorCode,
  SecurityProfile,
} from './types.ts';

const HEADER_CONTROL_CHAR_PATTERN = /[\r\n\0]/;

/** Structured error thrown when CDK security-defaults configuration fails validation. */
export class CdkSecurityDefaultsError extends Error {
  public readonly code: SecurityDefaultsErrorCode;
  public readonly field?: string;

  constructor(code: SecurityDefaultsErrorCode, message?: string, field?: string) {
    super(message ?? SECURITY_DEFAULTS_ERROR_REGISTRY[code].message);
    this.name = 'CdkSecurityDefaultsError';
    this.code = code;
    if (field !== undefined) {
      this.field = field;
    }
  }
}

/** Baseline Content-Security-Policy directive presets keyed by security profile. */
export const PROFILE_CSP_BASE: Readonly<Record<SecurityProfile, ContentSecurityPolicyDirectives>> = {
  strict: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    fontSrc: ["'self'", 'data:'],
    connectSrc: ["'self'", 'https:'],
    frameAncestors: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    objectSrc: ["'none'"],
    upgradeInsecureRequests: true,
  },
  balanced: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    fontSrc: ["'self'", 'data:', 'https:'],
    connectSrc: ["'self'", 'https:'],
    frameAncestors: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    objectSrc: ["'none'"],
    upgradeInsecureRequests: true,
  },
  relaxed: {
    defaultSrc: ["'self'", 'https:'],
    scriptSrc: ["'self'", "'unsafe-inline'", 'https:'],
    styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
    imgSrc: ["'self'", 'data:', 'https:'],
    fontSrc: ["'self'", 'data:', 'https:'],
    connectSrc: ["'self'", 'https:'],
    frameAncestors: ["'self'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    objectSrc: ["'none'"],
    upgradeInsecureRequests: true,
  },
};

/** Validates that a header value is non-empty and free of CR/LF/NUL control characters. */
export const assertSafeHeaderValue = (value: string, field: string): string => {
  if (value.trim().length === 0 || HEADER_CONTROL_CHAR_PATTERN.test(value)) {
    throw new CdkSecurityDefaultsError(
      SECURITY_DEFAULTS_ERROR_CODE.UNSAFE_HEADER_VALUE,
      `Header value for "${field}" must be non-empty and free of CR/LF/NUL control characters.`,
      field,
    );
  }
  return value.trim();
};

/** Serializes CSP directives in deterministic canonical order and enforces strict-profile safety. */
export const serializeCspDirectives = (
  directives: ContentSecurityPolicyDirectives,
  profile: SecurityProfile,
): string => {
  const ordered: ReadonlyArray<readonly [string, readonly string[] | undefined]> = [
    ['default-src', directives.defaultSrc],
    ['script-src', directives.scriptSrc],
    ['style-src', directives.styleSrc],
    ['img-src', directives.imgSrc],
    ['font-src', directives.fontSrc],
    ['connect-src', directives.connectSrc],
    ['frame-ancestors', directives.frameAncestors],
    ['base-uri', directives.baseUri],
    ['form-action', directives.formAction],
    ['object-src', directives.objectSrc],
  ];

  const parts: string[] = [];

  for (const [name, sources] of ordered) {
    if (!sources || sources.length === 0) {
      continue;
    }

    const cleaned = sources.map((source) =>
      assertSafeHeaderValue(source, `contentSecurityPolicy.${name}`),
    );

    if (profile === SECURITY_PROFILE.STRICT && cleaned.includes("'unsafe-eval'")) {
      throw new CdkSecurityDefaultsError(
        SECURITY_DEFAULTS_ERROR_CODE.INVALID_CSP_DIRECTIVE,
        `CSP directive "${name}" cannot include 'unsafe-eval' under strict security profile.`,
        `contentSecurityPolicy.${name}`,
      );
    }

    parts.push(`${name} ${cleaned.join(' ')}`);
  }

  if (directives.upgradeInsecureRequests) {
    parts.push('upgrade-insecure-requests');
  }

  if (parts.length === 0) {
    throw new CdkSecurityDefaultsError(
      SECURITY_DEFAULTS_ERROR_CODE.INVALID_CSP_DIRECTIVE,
      'Content-Security-Policy must contain at least one directive.',
      'contentSecurityPolicy',
    );
  }

  return parts.join('; ');
};
