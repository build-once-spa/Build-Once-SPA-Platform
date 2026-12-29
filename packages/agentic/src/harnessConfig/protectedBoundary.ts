import type { HarnessConfigActor } from './types.ts';

/** Canonical protected harness settings path suffixes that agents must never read or mutate. */
export const PROTECTED_HARNESS_SETTINGS_SUFFIXES = [
  '/.gemini/antigravity-cli/settings.json',
  '/.gemini/config/config.json',
] as const;

/** Error thrown when an `'agent'` actor attempts to read or mutate a protected harness settings file. */
export class ProtectedHarnessSettingsError extends Error {
  readonly targetPath: string;

  constructor(targetPath: string, message?: string) {
    super(message ?? `Refusing protected harness settings target in agent mode: ${targetPath}`);
    this.name = 'ProtectedHarnessSettingsError';
    this.targetPath = targetPath;
  }
}

const normalizePosix = (value: string): string => {
  return value.replace(/\\/g, '/').replace(/\/+$/, '');
};

const matchesSuffix = (normalizedTarget: string, rawSuffix: string): boolean => {
  const suffix = normalizePosix(rawSuffix);
  if (suffix.length === 0) return false;
  if (suffix.startsWith('/')) {
    return normalizedTarget.endsWith(suffix) || normalizedTarget === suffix.slice(1);
  }
  return normalizedTarget === suffix || normalizedTarget.endsWith(`/${suffix}`);
};

/** Returns true when `targetPath` points to a protected CLI/harness settings file. */
export const isProtectedHarnessSettingsPath = (
  targetPath: string,
  extraProtectedSuffixes: readonly string[] = [],
): boolean => {
  const normalizedTarget = normalizePosix(targetPath);
  const allSuffixes = [...PROTECTED_HARNESS_SETTINGS_SUFFIXES, ...extraProtectedSuffixes];
  return allSuffixes.some((suffix) => matchesSuffix(normalizedTarget, suffix));
};

/** Enforces that `'agent'` actors never mutate protected settings files (`'user'` actor required). */
export const assertMutableByActor = (
  targetPath: string,
  actor: HarnessConfigActor,
  extraProtectedSuffixes: readonly string[] = [],
): void => {
  if (actor === 'agent' && isProtectedHarnessSettingsPath(targetPath, extraProtectedSuffixes)) {
    throw new ProtectedHarnessSettingsError(targetPath);
  }
};
