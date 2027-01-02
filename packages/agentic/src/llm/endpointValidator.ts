import { LLM_DEFAULTS } from './llmDefaults.ts';
import type { LlmApiStyle, LlmEndpointConfig, LlmModelProfileSlot } from './types.ts';

/** Result of validating an `LlmEndpointConfig` against URL and egress invariants. */
export type EndpointValidationResult =
  | { readonly ok: true; readonly url: URL; readonly isLocal: boolean }
  | {
    readonly ok: false;
    readonly code: 'INVALID_BASE_URL' | 'EGRESS_POLICY_VIOLATION' | 'MISSING_AUTH_KEY';
    readonly message: string;
  };

const LOCAL_EXACT_HOSTS = new Set<string>(['localhost', '::1', '0.0.0.0']);
const LOCAL_SUFFIXES = Object.freeze(['.localhost', '.local', '.internal']);

const isPrivateIpv4 = (host: string): boolean => {
  const parts = host.split('.');
  if (parts.length !== 4) return false;

  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;

  const [a = -1, b = -1] = nums;
  if (a === 10 || a === 127) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;

  return a === 100 && b >= 64 && b <= 127;
};

/** Returns `true` when `hostname` resolves to localhost, `.local`, or RFC1918/CGNAT mesh. */
export const isLocalHostname = (hostname: string): boolean => {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return false;

  if (LOCAL_EXACT_HOSTS.has(normalized)) return true;
  if (LOCAL_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) return true;

  return isPrivateIpv4(normalized);
};

/** Validates `baseUrl`, `authMode`, and fail-closed `local-only` egress policy. */
export const validateLlmEndpoint = (config: LlmEndpointConfig): EndpointValidationResult => {
  let parsed: URL;
  try {
    parsed = new URL(config.baseUrl.trim());
  } catch {
    return {
      ok: false,
      code: 'INVALID_BASE_URL',
      message: `Invalid LLM baseUrl "${config.baseUrl}".`,
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      code: 'INVALID_BASE_URL',
      message: `Unsupported protocol "${parsed.protocol}" for LLM baseUrl; expected http: or https:.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: 'INVALID_BASE_URL',
      message: 'LLM baseUrl must not embed userinfo credentials.',
    };
  }

  const isLocal = isLocalHostname(parsed.hostname);
  const egressPolicy = config.egressPolicy ?? LLM_DEFAULTS.egressPolicy;
  if (egressPolicy === LLM_DEFAULTS.egressPolicy && !isLocal) {
    return {
      ok: false,
      code: 'EGRESS_POLICY_VIOLATION',
      message: `Egress policy "local-only" blocked non-local host "${parsed.hostname}".`,
    };
  }

  if (config.authMode !== 'none' && (!config.apiKey || config.apiKey.trim().length === 0)) {
    return {
      ok: false,
      code: 'MISSING_AUTH_KEY',
      message: `authMode "${config.authMode}" requires a non-empty apiKey.`,
    };
  }

  return { ok: true, url: parsed, isLocal };
};

/** Resolves the target model ID for a given role/profile slot. */
export const resolveModelForSlot = (
  config: LlmEndpointConfig,
  slot?: LlmModelProfileSlot,
  explicitModel?: string,
): string => {
  if (explicitModel && explicitModel.trim().length > 0) return explicitModel.trim();
  if (slot) {
    const alias = config.roleAliases?.[slot];
    if (alias && alias.trim().length > 0) return alias.trim();
  }
  if (config.defaultModel && config.defaultModel.trim().length > 0) return config.defaultModel.trim();
  return 'default';
};

const API_PATH_SUFFIX: Readonly<Record<LlmApiStyle, string>> = {
  'openai-chat': '/v1/chat/completions',
  'openai-responses': '/v1/responses',
  'anthropic-messages': '/v1/messages',
};

/** Builds the full HTTP endpoint URL for the configured `apiStyle`. */
export const buildEndpointUrl = (baseUrl: string, apiStyle: LlmApiStyle): string => {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  const suffix = API_PATH_SUFFIX[apiStyle];
  if (trimmed.endsWith(suffix)) return trimmed;
  if (trimmed.endsWith('/v1') && suffix.startsWith('/v1/')) {
    return `${trimmed}${suffix.slice(3)}`;
  }
  return `${trimmed}${suffix}`;
};
