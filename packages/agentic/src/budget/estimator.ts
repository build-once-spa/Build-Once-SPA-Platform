import { CURRENCY_TOKEN } from '#agentic/constants/atomicTokens';
import type { TranscriptUsageEstimate, TranscriptUsageInput } from './types.ts';

/** Centralized fallback defaults for transcript usage and cost estimation. */
export const BUDGET_ESTIMATOR_DEFAULTS = /*#__PURE__*/ Object.freeze({
  MODEL_TIER: 'standard',
  STANDARD_USD_PER_MILLION_TOKENS: 3.0,
  FALLBACK_TRANSCRIPT_BYTES: 0,
} as const);

/** Default fallback model tier used when neither `modelTier` nor `perMillionTokens` is supplied. */
export const DEFAULT_MODEL_TIER = BUDGET_ESTIMATOR_DEFAULTS.MODEL_TIER;

/** Default blended USD-per-1M-token rates by model tier for fallback estimation. */
export const MODEL_TIER_USD_PER_MILLION_TOKENS: Readonly<Record<string, number>> = {
  free: 0,
  local: 0,
  c0: 0,
  c1: 0,
  economy: 0.5,
  fast: 0.5,
  flash: 0.35,
  haiku: 0.8,
  standard: 3.0,
  c2: 3.0,
  sonnet: 3.0,
  frontier: 15.0,
  c3: 15.0,
  opus: 15.0,
};

const assertNonNegativeFinite = (label: string, value: number): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid ${label}: expected a non-negative finite number, received ${String(value)}.`);
  }

  return value;
};

/** Resolves the USD-per-1M-token rate from an explicit override or model-tier table. */
export const resolveModelTierRate = (
  modelTier?: string,
  perMillionTokens?: number,
): { readonly modelTier: string; readonly perMillionTokens: number } => {
  const normalizedTier = modelTier?.trim() || DEFAULT_MODEL_TIER;
  if (perMillionTokens !== undefined) {
    return {
      modelTier: normalizedTier,
      perMillionTokens: assertNonNegativeFinite('perMillionTokens', perMillionTokens),
    };
  }

  const rate = MODEL_TIER_USD_PER_MILLION_TOKENS[normalizedTier.toLowerCase()]
    ?? MODEL_TIER_USD_PER_MILLION_TOKENS[DEFAULT_MODEL_TIER]
    ?? BUDGET_ESTIMATOR_DEFAULTS.STANDARD_USD_PER_MILLION_TOKENS;

  return { modelTier: normalizedTier, perMillionTokens: rate };
};

const resolveTelemetryTokens = (input: TranscriptUsageInput): number | undefined => {
  if (input.totalTokens !== undefined) return assertNonNegativeFinite('totalTokens', input.totalTokens);
  if (input.tokens !== undefined) return assertNonNegativeFinite('tokens', input.tokens);
  if (input.inputTokens !== undefined || input.outputTokens !== undefined) {
    const inputCount = input.inputTokens === undefined ? 0 : assertNonNegativeFinite('inputTokens', input.inputTokens);
    const outputCount = input.outputTokens === undefined ? 0 : assertNonNegativeFinite('outputTokens', input.outputTokens);
    return inputCount + outputCount;
  }

  return undefined;
};

/**
 * Computes exact token/USD usage when telemetry is provided, falling back deterministically
 * to `Math.ceil(transcriptBytes / 4)` tokens and model-tier `perMillionTokens` rate when absent.
 */
export const estimateTranscriptUsage = (input: TranscriptUsageInput = {}): TranscriptUsageEstimate => {
  const { modelTier, perMillionTokens } = resolveModelTierRate(input.modelTier, input.perMillionTokens);
  const telemetryTokens = resolveTelemetryTokens(input);

  const tokens = telemetryTokens !== undefined
    ? telemetryTokens
    : Math.ceil(assertNonNegativeFinite('transcriptBytes', input.transcriptBytes ?? BUDGET_ESTIMATOR_DEFAULTS.FALLBACK_TRANSCRIPT_BYTES) / 4);
  const tokenSource: TranscriptUsageEstimate['tokenSource'] =
    telemetryTokens !== undefined ? 'telemetry' : 'transcript-bytes';

  const usd = input.usd !== undefined
    ? assertNonNegativeFinite(CURRENCY_TOKEN.USD, input.usd)
    : Number(((tokens / 1_000_000) * perMillionTokens).toFixed(8));
  const usdSource: TranscriptUsageEstimate['usdSource'] =
    input.usd !== undefined ? 'telemetry' : 'rate-estimated';

  return {
    tokens,
    usd,
    tokenSource,
    usdSource,
    modelTier,
    perMillionTokens,
  };
};
