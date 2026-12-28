/** Single upper-bound breakpoint mapping a contiguous numeric span to a discrete value `T`. */
export interface ContinuousBand<T> {
  readonly upTo: number;
  readonly value: T;
}

/** Input contract for constructing an immutable continuous-to-discrete quantizer. */
export interface ContinuousQuantizerSpec<T> {
  readonly bands: ReadonlyArray<ContinuousBand<T>>;
  readonly domain?: readonly [number, number];
  readonly hysteresis?: number;
}

/** Reusable pure mapper translating continuous inputs onto discrete buckets or cumulative tiers. */
export interface ContinuousQuantizer<T> {
  readonly domain: readonly [number, number];
  readonly bands: ReadonlyArray<ContinuousBand<T>>;
  resolve(input: number, previousValue?: T): T;
  resolveCumulative(input: number): readonly T[];
  normalize(raw: number, rawMin: number, rawMax: number): number;
}

const clampValue = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) throw new TypeError(`Expected finite continuous input, received ${String(value)}`);
  return Math.min(max, Math.max(min, value));
};

const validateQuantizerSpec = <T>(
  spec: ContinuousQuantizerSpec<T>,
): { min: number; max: number; hysteresis: number } => {
  const [min, max] = spec.domain ?? [0, 1];
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    throw new TypeError(`Quantizer domain [${String(min)}, ${String(max)}] must have finite min < max`);
  }
  if (!Array.isArray(spec.bands) || spec.bands.length === 0) {
    throw new TypeError('Quantizer requires a non-empty bands[] array');
  }
  const hysteresis = spec.hysteresis ?? 0;
  if (!Number.isFinite(hysteresis) || hysteresis < 0) {
    throw new TypeError(`Quantizer hysteresis must be finite and >= 0, received ${String(hysteresis)}`);
  }

  let prevUpTo = -Infinity;
  for (const band of spec.bands) {
    if (typeof band.upTo !== 'number' || Number.isNaN(band.upTo) || band.upTo <= prevUpTo) {
      throw new TypeError(`Quantizer bands[].upTo must increase strictly (invalid: ${String(band.upTo)})`);
    }
    prevUpTo = band.upTo;
  }

  return { min, max, hysteresis };
};

const findBandIndex = <T>(bands: ReadonlyArray<ContinuousBand<T>>, clamped: number): number => {
  const idx = bands.findIndex((band) => clamped <= band.upTo);
  return idx >= 0 ? idx : bands.length - 1;
};

/**
 * Creates an immutable continuous-to-discrete quantizer mapping inputs in `domain` (`[0, 1]` default)
 * onto ordered `bands`, with optional deadband `hysteresis` and `resolveCumulative` tier slices.
 */
export const createContinuousQuantizer = <T>(spec: ContinuousQuantizerSpec<T>): ContinuousQuantizer<T> => {
  const { min, max, hysteresis } = validateQuantizerSpec(spec);
  const frozenBands = Object.freeze(spec.bands.map((b) => Object.freeze({ ...b })));
  const frozenDomain = Object.freeze([min, max] as const);

  const resolveIndex = (input: number, previousValue?: T): number => {
    const clamped = clampValue(input, min, max);
    if (hysteresis > 0 && previousValue !== undefined) {
      const prevIdx = frozenBands.findIndex((b) => Object.is(b.value, previousValue));
      if (prevIdx >= 0) {
        const prevLow = prevIdx === 0 ? -Infinity : (frozenBands[prevIdx - 1]?.upTo ?? -Infinity);
        const prevHigh = frozenBands[prevIdx]?.upTo ?? Infinity;
        if (clamped >= prevLow - hysteresis && clamped <= prevHigh + hysteresis) {
          return prevIdx;
        }
      }
    }
    return findBandIndex(frozenBands, clamped);
  };

  return {
    domain: frozenDomain,
    bands: frozenBands,
    resolve: (input, previousValue) => {
      const band = frozenBands[resolveIndex(input, previousValue)] ?? frozenBands[frozenBands.length - 1];
      if (!band) throw new TypeError('Quantizer bands cannot be empty');
      return band.value;
    },
    resolveCumulative: (input) => {
      const idx = resolveIndex(input);
      return frozenBands.slice(0, idx + 1).map((b) => b.value);
    },
    normalize: (raw, rawMin, rawMax) => {
      if (!Number.isFinite(raw) || !Number.isFinite(rawMin) || !Number.isFinite(rawMax) || rawMax <= rawMin) {
        throw new TypeError('normalize requires finite inputs with rawMax > rawMin');
      }
      const ratio = (raw - rawMin) / (rawMax - rawMin);
      return clampValue(min + ratio * (max - min), min, max);
    },
  };
};

/** Partitions a continuous `[min, max]` domain evenly across a finite ordered list of discrete values. */
export const createUniformQuantizer = <T>(
  values: ReadonlyArray<T>,
  domain: readonly [number, number] = [0, 1],
  hysteresis = 0,
): ContinuousQuantizer<T> => {
  if (values.length === 0) throw new TypeError('createUniformQuantizer requires at least one discrete value');
  const [min, max] = domain;
  const span = max - min;
  const bands: ContinuousBand<T>[] = values.map((value, idx) => ({
    upTo: idx === values.length - 1 ? max : min + ((idx + 1) / values.length) * span,
    value,
  }));
  return createContinuousQuantizer({ domain, bands, hysteresis });
};
