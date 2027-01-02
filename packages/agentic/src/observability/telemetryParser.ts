import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '../profiles/constants.ts';
import { isTelemetryGateStatus, isTelemetryTokenEvidence } from './telemetryErrorRegistry.ts';
import { TelemetryValidationError, normalizeTelemetryCostClass } from './telemetryValidator.ts';
import type {
  SessionTelemetryInput,
  TelemetryGateStatus,
  TelemetryTokenEvidence,
} from './types.ts';

const getField = (map: ReadonlyMap<string, unknown>, key: string): unknown => {
  return map.get(key);
};

const getStr = (map: ReadonlyMap<string, unknown>, key: string): string | undefined => {
  const val = getField(map, key);
  return typeof val === 'string' ? val : undefined;
};

const getNum = (map: ReadonlyMap<string, unknown>, key: string): number | undefined => {
  const val = getField(map, key);
  return typeof val === 'number' ? val : undefined;
};

const parseGateOutcomes = (raw: unknown): Readonly<Record<string, TelemetryGateStatus>> => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, TelemetryGateStatus> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (isTelemetryGateStatus(val)) {
      out[key] = val;
    } else {
      throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid gate status "${String(val)}" for "${key}".`);
    }
  }
  return out;
};

const parseTokenEvidence = (raw: unknown): TelemetryTokenEvidence | undefined => {
  if (raw === undefined) return undefined;
  if (isTelemetryTokenEvidence(raw)) return raw;
  throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid tokenEvidence "${String(raw)}".`);
};

/** Parses and narrows a raw JSON telemetry line into `SessionTelemetryInput` without unsafe casts. */
export const parseSessionTelemetryInput = (rawJsonLine: string): SessionTelemetryInput => {
  const parsed: unknown = JSON.parse(rawJsonLine);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', 'Telemetry ledger entry must be a JSON object.');
  }

  const map = new Map<string, unknown>(Object.entries(parsed));
  const rawTaskClass = getStr(map, 'taskClass') ?? '';
  if (!isAgenticTaskClass(rawTaskClass)) {
    throw new TelemetryValidationError(
      'INVALID_TELEMETRY_FIELD',
      `Invalid taskClass "${rawTaskClass}". Expected: ${CANONICAL_TASK_CLASSES.join(', ')}.`,
    );
  }

  const rawCostClass = getStr(map, 'costClass') ?? '';
  const costClass = normalizeTelemetryCostClass(rawCostClass);
  if (!costClass) {
    throw new TelemetryValidationError('INVALID_TELEMETRY_FIELD', `Invalid costClass "${rawCostClass}". Expected C0..C3.`);
  }

  const toolsUsedRaw = getField(map, 'toolsUsed');
  const toolsUsed = Array.isArray(toolsUsedRaw)
    ? toolsUsedRaw.filter((item): item is string => typeof item === 'string')
    : undefined;
  const tokenEvidence = parseTokenEvidence(getField(map, 'tokenEvidence'));

  const sessionId = getStr(map, 'sessionId');
  const parentSessionId = getStr(map, 'parentSessionId');
  const timestamp = getStr(map, 'timestamp');

  const estimatedInputTokens = getNum(map, 'estimatedInputTokens');
  const estimatedOutputTokens = getNum(map, 'estimatedOutputTokens');
  const estimatedUsd = getNum(map, 'estimatedUsd');
  const durationMs = getNum(map, 'durationMs');

  return {
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(parentSessionId === undefined ? {} : { parentSessionId }),
    ...(timestamp === undefined ? {} : { timestamp }),
    repo: getStr(map, 'repo') ?? '',
    taskClass: rawTaskClass,
    toolId: getStr(map, 'toolId') ?? '',
    modelId: getStr(map, 'modelId') ?? '',
    costClass,
    ...(toolsUsed === undefined ? {} : { toolsUsed }),
    filesTouchedCount: getNum(map, 'filesTouchedCount') ?? Number.NaN,
    commandsRunCount: getNum(map, 'commandsRunCount') ?? Number.NaN,
    gateOutcomes: parseGateOutcomes(getField(map, 'gateOutcomes')),
    handbackCount: getNum(map, 'handbackCount') ?? Number.NaN,
    ...(tokenEvidence === undefined ? {} : { tokenEvidence }),
    ...(estimatedInputTokens === undefined ? {} : { estimatedInputTokens }),
    ...(estimatedOutputTokens === undefined ? {} : { estimatedOutputTokens }),
    ...(estimatedUsd === undefined ? {} : { estimatedUsd }),
    ...(durationMs === undefined ? {} : { durationMs }),
  };
};
