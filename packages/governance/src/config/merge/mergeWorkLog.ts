import type { GovernanceConfig } from '../types/governance.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

const ALLOWED_KEYS = new Set(['verbosity', 'delimiter', 'requireScriptLinks']);

const invalidWorkLog: (message: string) => never = (message) => {
  throw new Error(`Invalid workLog config: ${message}`);
};

/** Validates and merges the disjoint workLog setting (false | true | thin object) onto resolved defaults. */
export const mergeWorkLogPolicy = (
  base: ResolvedGovernanceConfig['workLog'],
  override?: GovernanceConfig['workLog'],
): ResolvedGovernanceConfig['workLog'] => {
  if (override === undefined) return base;
  const value: unknown = override;

  if (typeof value === 'boolean') return { ...base, enabled: value };

  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    invalidWorkLog('expected false, true, or a plain object with verbosity/delimiter/requireScriptLinks');
  }

  for (const key of Object.keys(value)) {
    if (!ALLOWED_KEYS.has(key)) invalidWorkLog(`unknown property "${key}"`);
  }

  const rawVerbosity: unknown = Reflect.get(value, 'verbosity');
  if (rawVerbosity !== undefined && rawVerbosity !== 'concise' && rawVerbosity !== 'detailed') {
    invalidWorkLog('verbosity must be "concise" or "detailed"');
  }

  const rawDelimiter: unknown = Reflect.get(value, 'delimiter');
  if (rawDelimiter !== undefined && typeof rawDelimiter !== 'string') {
    invalidWorkLog('delimiter must be a string');
  }

  const rawRequireLinks: unknown = Reflect.get(value, 'requireScriptLinks');
  if (rawRequireLinks !== undefined && typeof rawRequireLinks !== 'boolean') {
    invalidWorkLog('requireScriptLinks must be a boolean');
  }

  return {
    enabled: true,
    verbosity: rawVerbosity === undefined ? base.verbosity : rawVerbosity,
    delimiter: rawDelimiter === undefined ? base.delimiter : rawDelimiter,
    requireScriptLinks: rawRequireLinks === undefined ? base.requireScriptLinks : rawRequireLinks,
  };
};
