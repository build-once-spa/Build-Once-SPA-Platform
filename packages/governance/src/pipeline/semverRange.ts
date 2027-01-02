const parseSemver = (raw: string): readonly [number, number, number] | null => {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(raw.trim());
  if (!m?.[1] || !m[2] || !m[3]) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

/** Checks whether a locked semver string satisfies a simple declared npm range (`*`, `^`, `~`, exact). */
export const satisfiesSimpleRange = (lockedVersion: string, declaredRange: string): boolean => {
  const range = declaredRange.trim();
  if (range === '*' || range === 'latest' || range.startsWith('workspace:') || range.startsWith('file:')) return true;

  const locked = parseSemver(lockedVersion);
  if (!locked) return false;

  if (range.startsWith('^')) {
    const min = parseSemver(range.slice(1));
    if (!min) return true;
    if (locked[0] !== min[0]) return false;
    if (min[0] === 0 && locked[1] !== min[1]) return false;
    return locked[1] > min[1] || (locked[1] === min[1] && locked[2] >= min[2]);
  }

  if (range.startsWith('~')) {
    const min = parseSemver(range.slice(1));
    return !min || (locked[0] === min[0] && locked[1] === min[1] && locked[2] >= min[2]);
  }

  const exact = parseSemver(range);
  return !exact || (locked[0] === exact[0] && locked[1] === exact[1] && locked[2] === exact[2]);
};
