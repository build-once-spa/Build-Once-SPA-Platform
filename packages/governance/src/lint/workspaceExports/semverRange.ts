type SemverTuple = readonly [number, number, number];

const parseSemverTuple = (raw: string): SemverTuple | null => {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(raw.trim());
  if (!match?.[1] || !match[2] || !match[3]) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

const compareSemverTuples = (a: SemverTuple, b: SemverTuple): number => {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] - b[1];
  return a[2] - b[2];
};

/** Returns `true` when `version` satisfies a single declared npm dependency range. */
export const satisfiesSemverRange = (version: string, declaredRange: string): boolean => {
  const range = declaredRange.trim();
  if (range === '*' || range === 'latest' || range.startsWith('workspace:') || range.startsWith('file:')) {
    return true;
  }

  const target = parseSemverTuple(version);
  if (!target) return false;

  if (range.startsWith('^')) {
    const min = parseSemverTuple(range.slice(1));
    if (!min) return true;
    if (target[0] !== min[0]) return false;
    if (min[0] === 0 && target[1] !== min[1]) return false;
    return compareSemverTuples(target, min) >= 0;
  }

  if (range.startsWith('~')) {
    const min = parseSemverTuple(range.slice(1));
    return !min || (target[0] === min[0] && target[1] === min[1] && target[2] >= min[2]);
  }

  if (range.startsWith('>=')) {
    const min = parseSemverTuple(range.slice(2));
    return !min || compareSemverTuples(target, min) >= 0;
  }

  const exact = parseSemverTuple(range);
  return !exact || compareSemverTuples(target, exact) === 0;
};
