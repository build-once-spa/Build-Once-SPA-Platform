/** Default protected branch patterns blocked by `VcsPort.isProtectedRef`. */
export const DEFAULT_PROTECTED_REFS: readonly string[] = ['main', 'master', 'release/*'];

const matchesRefPattern = (branch: string, pattern: string): boolean => {
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1);
    return branch.startsWith(prefix);
  }
  return branch === pattern;
};

/** Returns `true` when `branch` matches any protected branch pattern (or is `null`/detached). */
export const isProtectedVcsRef = (
  branch: string | null,
  protectedRefs: readonly string[] = DEFAULT_PROTECTED_REFS,
): boolean => {
  if (!branch) return false;
  const normalized = branch.replace(/^refs\/heads\//, '');
  return protectedRefs.some((pattern) => matchesRefPattern(normalized, pattern));
};
