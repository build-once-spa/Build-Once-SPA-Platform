import type { GovernanceConfig, ResolvedGovernanceConfig } from './types.ts';

const ALLOWED_KEYS = new Set(['verbosity', 'delimiter', 'requireScriptLinks']);

function invalidWorkLog(message: string): never {
  throw new Error(`Invalid workLog config: ${message}`);
}

/** Validates and merges the disjoint workLog setting (false | true | thin object) onto resolved defaults. */
export function mergeWorkLogPolicy(
  base: ResolvedGovernanceConfig['workLog'],
  override?: GovernanceConfig['workLog'],
): ResolvedGovernanceConfig['workLog'] {
  if (override === undefined) return base;
  const value: unknown = override;

  if (typeof value === 'boolean') return { ...base, enabled: value };

  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    invalidWorkLog('expected false, true, or a plain object with verbosity/delimiter/requireScriptLinks');
  }
  const raw = value as Record<string, unknown>;

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_KEYS.has(key)) invalidWorkLog(`unknown property "${key}"`);
  }

  if (raw['verbosity'] !== undefined && raw['verbosity'] !== 'concise' && raw['verbosity'] !== 'detailed') {
    invalidWorkLog('verbosity must be "concise" or "detailed"');
  }

  if (raw['delimiter'] !== undefined && typeof raw['delimiter'] !== 'string') {
    invalidWorkLog('delimiter must be a string');
  }

  if (raw['requireScriptLinks'] !== undefined && typeof raw['requireScriptLinks'] !== 'boolean') {
    invalidWorkLog('requireScriptLinks must be a boolean');
  }
  return {
    enabled: true,
    verbosity: (raw['verbosity'] as 'concise' | 'detailed' | undefined) ?? base.verbosity,
    delimiter: (raw['delimiter'] as string | undefined) ?? base.delimiter,
    requireScriptLinks: (raw['requireScriptLinks'] as boolean | undefined) ?? base.requireScriptLinks,
  };
}
