/** Describes key-domain drift between a primary table and a companion registry. */
export interface GovernanceSpanCoverageMismatch {
  readonly missingInCompanion: readonly string[];
  readonly extraInCompanion: readonly string[];
}

/** Result of evaluating runtime totality between two coupled registries. */
export interface GovernanceSpanCoverageResult {
  readonly ok: boolean;
  readonly primaryCount: number;
  readonly companionCount: number;
  readonly mismatch: GovernanceSpanCoverageMismatch;
}

/** Typed error thrown when a closed-world registry lookup encounters an unknown key. */
export class UnknownRegistryKeyError extends Error {
  readonly registryName: string;
  readonly key: string;

  constructor(registryName: string, key: string) {
    super(`Unknown key "${key}" in closed-world registry "${registryName}".`);
    this.name = 'UnknownRegistryKeyError';
    this.registryName = registryName;
    this.key = key;
  }
}

/** Compares the own enumerable key sets of two coupled registries and returns any drift. */
export const checkSpanCoverage = (
  primary: Readonly<Record<string, unknown>>,
  companion: Readonly<Record<string, unknown>>,
): GovernanceSpanCoverageResult => {
  const primaryKeys = Object.keys(primary);
  const companionKeys = Object.keys(companion);
  const primarySet = new Set<string>(primaryKeys);
  const companionSet = new Set<string>(companionKeys);

  const missingInCompanion = primaryKeys.filter((k) => !companionSet.has(k));
  const extraInCompanion = companionKeys.filter((k) => !primarySet.has(k));

  return {
    ok: missingInCompanion.length === 0 && extraInCompanion.length === 0,
    primaryCount: primaryKeys.length,
    companionCount: companionKeys.length,
    mismatch: { missingInCompanion, extraInCompanion },
  };
};

/** Asserts that `primary` and `companion` share the exact same key domain, throwing on drift. */
export const assertSpanCoverage = (
  spanName: string,
  primary: Readonly<Record<string, unknown>>,
  companion: Readonly<Record<string, unknown>>,
): void => {
  const result = checkSpanCoverage(primary, companion);
  if (result.ok) return;

  const parts: string[] = [];
  if (result.mismatch.missingInCompanion.length > 0) {
    parts.push(`missing in companion: [${result.mismatch.missingInCompanion.join(', ')}]`);
  }
  if (result.mismatch.extraInCompanion.length > 0) {
    parts.push(`extra in companion: [${result.mismatch.extraInCompanion.join(', ')}]`);
  }
  throw new Error(`CoupledSpan "${spanName}" totality violation: ${parts.join('; ')}.`);
};
