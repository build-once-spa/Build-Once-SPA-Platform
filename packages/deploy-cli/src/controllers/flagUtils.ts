import type { CliFlags } from '../types/dependencies.ts';

export const getRequiredFlag = (flags: CliFlags, key: string): string | null => {
  const value = flags[key];
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  return value.trim();
};

export const getOptionalFlag = (
  flags: CliFlags,
  key: string,
): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};
