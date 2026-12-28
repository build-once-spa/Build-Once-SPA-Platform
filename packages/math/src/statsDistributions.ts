/** Draws a normal random sample `N(mean, stdDev^2)` using the Box-Muller transform. */
export const sampleNormal = (rng: () => number = Math.random, mean = 0, stdDev = 1): number => {
  const z = Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
  return mean + z * stdDev;
};

/** Draws a sample from `Gamma(shape, 1)` via Marsaglia-Tsang with shape-boost for `shape < 1`. */
export const sampleGamma = (shape: number, rng: () => number = Math.random): number => {
  if (!Number.isFinite(shape) || shape <= 0) return 1e-6;
  if (shape < 1) return sampleGamma(shape + 1, rng) * Math.pow(Math.max(1e-12, rng()), 1 / shape);

  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const x = sampleNormal(rng);
    const v = Math.pow(1 + c * x, 3);
    if (v <= 0) continue;

    const u = Math.max(1e-12, rng());
    if (u < 1 - 0.0331 * Math.pow(x, 4) || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
  return Math.max(1e-6, shape);
};

/** Draws a sample from `Beta(alpha, beta)` via the Marsaglia-Tsang Gamma ratio. */
export const sampleBeta = (alpha: number, beta: number, rng: () => number = Math.random): number => {
  const x = sampleGamma(Math.max(0.01, alpha), rng);
  const y = sampleGamma(Math.max(0.01, beta), rng);
  return x / (x + y);
};
