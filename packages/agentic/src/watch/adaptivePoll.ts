/** Configuration bounds for adaptive PR check poll decay (`#124`). */
export interface AdaptivePollConfig {
  readonly initialDelayMs: number;
  readonly fastDelayMs: number;
  readonly tightenAfterMs: number;
  readonly tightenPendingThreshold: number;
  readonly maxPolls: number;
}

/** Default 8s -> 2s adaptive PR poll schedule keeping 3-minute watches under ~1% of GitHub hourly quota. */
export const DEFAULT_ADAPTIVE_POLL_CONFIG: AdaptivePollConfig = {
  initialDelayMs: 8_000,
  fastDelayMs: 2_000,
  tightenAfterMs: 30_000,
  tightenPendingThreshold: 2,
  maxPolls: 180,
};

/** Resolves partial caller poll overrides cleanly onto `DEFAULT_ADAPTIVE_POLL_CONFIG`. */
export const resolveAdaptivePollConfig = (overrides?: Partial<AdaptivePollConfig>): AdaptivePollConfig => {
  return {
    initialDelayMs: clampPositive(overrides?.initialDelayMs, DEFAULT_ADAPTIVE_POLL_CONFIG.initialDelayMs),
    fastDelayMs: clampPositive(overrides?.fastDelayMs, DEFAULT_ADAPTIVE_POLL_CONFIG.fastDelayMs),
    tightenAfterMs: clampPositive(overrides?.tightenAfterMs, DEFAULT_ADAPTIVE_POLL_CONFIG.tightenAfterMs),
    tightenPendingThreshold: clampPositive(
      overrides?.tightenPendingThreshold,
      DEFAULT_ADAPTIVE_POLL_CONFIG.tightenPendingThreshold,
    ),
    maxPolls: clampPositive(overrides?.maxPolls, DEFAULT_ADAPTIVE_POLL_CONFIG.maxPolls),
  };
};

const clampPositive = (value: number | undefined, fallback: number): number => {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.floor(value) : fallback;
};

/** Computes the next PR check poll delay (`initialDelayMs` early, tightening to `fastDelayMs` near finish). */
export const computeAdaptivePollDelayMs = (
  elapsedMs: number,
  pendingCount: number,
  overrides?: Partial<AdaptivePollConfig>,
): number => {
  const cfg = resolveAdaptivePollConfig(overrides);
  const tailPending = pendingCount > 0 && pendingCount <= cfg.tightenPendingThreshold;
  return elapsedMs >= cfg.tightenAfterMs || tailPending ? cfg.fastDelayMs : cfg.initialDelayMs;
};

/** Returns true when a normalized `gh pr checks` bucket represents an active/pending check run. */
export const isPendingCheckBucket = (bucket: string): boolean => {
  const normalized = bucket.trim().toLowerCase();
  return normalized === 'pending' || normalized === 'in_progress' || normalized === 'queued';
};

/** Returns true when a normalized `gh pr checks` bucket represents a failing or cancelled check run. */
export const isFailedCheckBucket = (bucket: string): boolean => {
  const normalized = bucket.trim().toLowerCase();
  return normalized === 'fail' || normalized === 'cancel';
};
