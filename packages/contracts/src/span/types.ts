/**
 * Compile-time coupled registry pair sharing an identical finite key domain `TKey`.
 * Enforces that both tables declare the exact same closed-world key set.
 */
export interface CoupledSpan<TKey extends string, TA, TB> {
  readonly primary: Readonly<Record<TKey, TA>>;
  readonly companion: Readonly<Record<TKey, TB>>;
}

/** Describes key-domain drift between a primary table and a companion registry. */
export interface SpanCoverageMismatch<TKey extends string = string> {
  readonly missingInCompanion: readonly TKey[];
  readonly extraInCompanion: readonly TKey[];
}

/** Result of evaluating runtime totality between two coupled registries. */
export interface SpanCoverageResult<TKey extends string = string> {
  readonly ok: boolean;
  readonly primaryCount: number;
  readonly companionCount: number;
  readonly mismatch: SpanCoverageMismatch<TKey>;
}
