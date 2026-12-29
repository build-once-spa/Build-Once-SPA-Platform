import type { GovernanceCliFlags } from './types.ts';

export const getOptionalFlag = (flags: GovernanceCliFlags, name: string): string | undefined => {
  const val = flags[name];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
};

export const getOptionalNumberFlag = (flags: GovernanceCliFlags, name: string): number | undefined => {
  const raw = getOptionalFlag(flags, name);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const getCsvFlag = (flags: GovernanceCliFlags, name: string): string[] | undefined => {
  const raw = getOptionalFlag(flags, name);
  if (!raw) return undefined;

  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const parseRepoSlug = (slug: string): { owner: string; repo: string } | null => {
  const parts = slug.trim().split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { owner: parts[0], repo: parts[1] };
};
