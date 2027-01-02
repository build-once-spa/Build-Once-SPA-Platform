import fs from 'node:fs';
import path from 'node:path';
import type {
  WaiverEntry,
  WaiverLoadOptions,
  WaiverRegistryResult,
  WaiverTelemetry,
  WaiverValidationError,
} from './types.ts';
import { DEFAULT_WAIVER_MAX_DAYS, parseIsoMs, validateWaiverEntry } from './waiverValidation.ts';
import { createWaiverValidationError } from './waiverErrors.ts';

/** Default relative path to the time-boxed waiver registry. */
export const DEFAULT_WAIVERS_PATH = '.build-once/waivers.json';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const buildTelemetry = (
  activeWaivers: readonly WaiverEntry[],
  expiredWaivers: readonly WaiverEntry[],
  errors: readonly WaiverValidationError[],
): WaiverTelemetry => {
  const owners = [...new Set(activeWaivers.map((w) => w.owner))].sort();
  const sortedExpiries = activeWaivers
    .map((w) => ({ raw: w.expiresAt, ms: parseIsoMs(w.expiresAt) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.ms - b.ms);
  const nearestExpiry = sortedExpiries[0]?.raw;

  return {
    activeCount: activeWaivers.length,
    expiredCount: expiredWaivers.length,
    errorCount: errors.length,
    ...(nearestExpiry === undefined ? {} : { nearestExpiry }),
    owners,
  };
};

/** Loads and validates `.build-once/waivers.json`, failing closed on malformed or expired entries. */
export const loadWaiverRegistry = (options: WaiverLoadOptions): WaiverRegistryResult => {
  const waiversPath = path.resolve(options.rootDir, options.waiversPath ?? DEFAULT_WAIVERS_PATH);
  if (!fs.existsSync(waiversPath)) {
    return {
      ok: true, exists: false, waiversPath, activeWaivers: [], expiredWaivers: [], errors: [],
      telemetry: {
        activeCount: 0,
        expiredCount: 0,
        errorCount: 0,
        owners: [],
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(waiversPath, 'utf8'));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const errors: WaiverValidationError[] = [createWaiverValidationError(-1, 'INVALID_JSON', `Invalid JSON in ${waiversPath}: ${msg}`)];
    return {
      ok: false,
      exists: true,
      waiversPath,
      activeWaivers: [],
      expiredWaivers: [],
      errors,
      telemetry: buildTelemetry([], [], errors),
    };
  }

  const rawEntries = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed['waivers']) ? parsed['waivers'] : undefined;
  if (!rawEntries) {
    const errors: WaiverValidationError[] = [createWaiverValidationError(-1, 'INVALID_SCHEMA', `${waiversPath} must be an array or { "waivers": [...] }.`)];
    return {
      ok: false,
      exists: true,
      waiversPath,
      activeWaivers: [],
      expiredWaivers: [],
      errors,
      telemetry: buildTelemetry([], [], errors),
    };
  }

  const nowMs = (options.now ?? new Date()).getTime();
  const maxDays = options.maxDays ?? DEFAULT_WAIVER_MAX_DAYS;
  const activeWaivers: WaiverEntry[] = [];
  const expiredWaivers: WaiverEntry[] = [];
  const errors: WaiverValidationError[] = [];

  for (let i = 0; i < rawEntries.length; i += 1) {
    const res = validateWaiverEntry(rawEntries[i], i, nowMs, maxDays);
    errors.push(...res.errors);
    if (res.expired && res.waiver) expiredWaivers.push(res.waiver);
    else if (res.errors.length === 0 && res.waiver) activeWaivers.push(res.waiver);
  }

  return {
    ok: errors.length === 0 && expiredWaivers.length === 0,
    exists: true,
    waiversPath,
    activeWaivers,
    expiredWaivers,
    errors,
    telemetry: buildTelemetry(activeWaivers, expiredWaivers, errors),
  };
};
