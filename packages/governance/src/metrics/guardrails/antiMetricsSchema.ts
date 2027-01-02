import { AntiMetricsValidationError } from './antiMetricsConfig.ts';
import { ANTI_METRICS_VIOLATION_CODE } from './antiMetricsRegistries.ts';
import { ANTI_METRICS_SCHEMA_VERSION, isLegacyAssessmentScope } from './antiMetricsScopeRegistries.ts';
import {
  EVALUATION_TRACK,
  METRIC_SIGNAL_KIND,
  isEvaluationTrack,
  isMetricSignalKind,
} from './antiMetricsSignalRegistries.ts';
import type {
  AntiMetricsGuardrailConfig,
  AntiMetricsGuardrailInput,
  CollaborationSignalInput,
  LegacyDebtAssessmentInput,
  LevelDecisionCandidateInput,
} from './types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const requireNonEmptyString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) throw new AntiMetricsValidationError(`${field} must be a non-empty string.`);
  return value.trim();
};

const requireNonNegativeNumber = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new AntiMetricsValidationError(`${field} must be a finite non-negative number.`);
  return value;
};

const requireBoolean = (value: unknown, field: string): boolean => {
  if (typeof value !== 'boolean') throw new AntiMetricsValidationError(`${field} must be a boolean.`);
  return value;
};

const parseLegacyAssessments = (raw: unknown): readonly LegacyDebtAssessmentInput[] => {
  if (!Array.isArray(raw)) throw new AntiMetricsValidationError('legacyAssessments must be an array.');
  return raw.map((entry, idx) => {
    if (!isRecord(entry)) throw new AntiMetricsValidationError(`legacyAssessments[${idx}] must be an object.`);
    const scope = entry['scope'];
    if (!isLegacyAssessmentScope(scope)) throw new AntiMetricsValidationError(`legacyAssessments[${idx}].scope must be "changed-lines" or "whole-file".`);

    return {
      filePath: requireNonEmptyString(entry['filePath'], `legacyAssessments[${idx}].filePath`),
      scope,
      penaltyApplied: requireNonNegativeNumber(entry['penaltyApplied'], `legacyAssessments[${idx}].penaltyApplied`),
      isLegacyFile: requireBoolean(entry['isLegacyFile'], `legacyAssessments[${idx}].isLegacyFile`),
    };
  });
};

const parseCollaborationSignals = (raw: unknown): readonly CollaborationSignalInput[] => {
  if (!Array.isArray(raw)) throw new AntiMetricsValidationError('collaborationSignals must be an array.');
  return raw.map((entry, idx) => {
    if (!isRecord(entry)) throw new AntiMetricsValidationError(`collaborationSignals[${idx}] must be an object.`);

    return {
      contributorId: requireNonEmptyString(entry['contributorId'], `collaborationSignals[${idx}].contributorId`),
      departureOrSupportEvents: requireNonNegativeNumber(entry['departureOrSupportEvents'], `collaborationSignals[${idx}].departureOrSupportEvents`),
      punitivePenaltyApplied: requireNonNegativeNumber(entry['punitivePenaltyApplied'], `collaborationSignals[${idx}].punitivePenaltyApplied`),
    };
  });
};

const parseLevelCandidate = (entry: unknown, idx: number): LevelDecisionCandidateInput => {
  if (!isRecord(entry)) throw new AntiMetricsValidationError(`levelCandidates[${idx}] must be an object.`);
  const rawSignals = entry['signalsUsed'];
  if (!Array.isArray(rawSignals)) throw new AntiMetricsValidationError(`levelCandidates[${idx}].signalsUsed must be an array.`);

  const signalsUsed = rawSignals.map((sig, sIdx) => {
    if (!isMetricSignalKind(sig)) throw new AntiMetricsValidationError(`levelCandidates[${idx}].signalsUsed[${sIdx}] is not a valid MetricSignalKind.`);
    return sig;
  });

  const track = entry['evaluationTrack'];
  if (!isEvaluationTrack(track)) throw new AntiMetricsValidationError(`levelCandidates[${idx}].evaluationTrack is not a valid EvaluationTrack.`);

  return {
    subjectId: requireNonEmptyString(entry['subjectId'], `levelCandidates[${idx}].subjectId`),
    targetLevel: requireNonEmptyString(entry['targetLevel'], `levelCandidates[${idx}].targetLevel`),
    consecutiveQualifyingPeriods: requireNonNegativeNumber(entry['consecutiveQualifyingPeriods'], `levelCandidates[${idx}].consecutiveQualifyingPeriods`),
    signalsUsed,
    includesRawCoachingAnchors: requireBoolean(entry['includesRawCoachingAnchors'], `levelCandidates[${idx}].includesRawCoachingAnchors`),
    evaluationTrack: track,
  };
};

const parseLevelCandidates = (raw: unknown): readonly LevelDecisionCandidateInput[] => {
  if (!Array.isArray(raw)) throw new AntiMetricsValidationError('levelCandidates must be an array.');
  return raw.map(parseLevelCandidate);
};

const parseConfigOverride = (raw: unknown): Partial<AntiMetricsGuardrailConfig> => {
  if (!isRecord(raw)) throw new AntiMetricsValidationError('config must be an object.');
  const out: Record<string, boolean | number> = {};

  for (const key of [
    'enabled',
    'requireMultiSignalForPromotion',
    'forbidWholeFileLegacyPenalty',
    'forbidPunitiveCollaborationScoring',
    'isolateCoachingFromCalibrated',
  ] as const) {
    if (raw[key] !== undefined) out[key] = requireBoolean(raw[key], `config.${key}`);
  }

  if (raw['minConsecutivePeriodsForLevelDecision'] !== undefined) {
    out['minConsecutivePeriodsForLevelDecision'] = requireNonNegativeNumber(raw['minConsecutivePeriodsForLevelDecision'], 'config.minConsecutivePeriodsForLevelDecision');
  }
  return out;
};

/** Validates an untrusted JSON payload against the `AntiMetricsGuardrailInput` contract. */
export const validateAntiMetricsInput = (raw: unknown): AntiMetricsGuardrailInput => {
  if (!isRecord(raw)) throw new AntiMetricsValidationError('Anti-metrics input payload must be a JSON object.');
  const schemaVersion = raw['schemaVersion'];
  if (schemaVersion !== undefined && schemaVersion !== ANTI_METRICS_SCHEMA_VERSION) {
    throw new AntiMetricsValidationError(`Unsupported schemaVersion "${String(schemaVersion)}".`);
  }

  const scope = requireNonEmptyString(raw['scope'], 'scope');
  return {
    ...(schemaVersion === ANTI_METRICS_SCHEMA_VERSION ? { schemaVersion } : {}),
    scope,
    ...(raw['config'] !== undefined ? { config: parseConfigOverride(raw['config']) } : {}),
    ...(raw['legacyAssessments'] !== undefined ? { legacyAssessments: parseLegacyAssessments(raw['legacyAssessments']) } : {}),
    ...(raw['collaborationSignals'] !== undefined ? { collaborationSignals: parseCollaborationSignals(raw['collaborationSignals']) } : {}),
    ...(raw['levelCandidates'] !== undefined ? { levelCandidates: parseLevelCandidates(raw['levelCandidates']) } : {}),
  };
};

/** JSON Schema (Draft 2020-12) for serialized `AntiMetricsGuardrailReport` artifacts. */
export const ANTI_METRICS_REPORT_JSON_SCHEMA = Object.freeze({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'AntiMetricsGuardrailReport',
  type: 'object',
  required: [
    'schemaVersion',
    'ok',
    'enabled',
    'scope',
    'config',
    'checkedCounts',
    'violations',
  ],
  properties: {
    schemaVersion: { const: ANTI_METRICS_SCHEMA_VERSION },
    ok: { type: 'boolean' },
    enabled: { type: 'boolean' },
    scope: { type: 'string', minLength: 1 },
    violations: {
      type: 'array',
      items: {
        type: 'object',
        required: ['code', 'subject', 'message', 'remediation'],
        properties: {
          code: { enum: Object.values(ANTI_METRICS_VIOLATION_CODE) },
          subject: { type: 'string' },
          message: { type: 'string' },
          remediation: { type: 'string' },
        },
      },
    },
  },
  $defs: { evaluationTracks: Object.values(EVALUATION_TRACK), signalKinds: Object.values(METRIC_SIGNAL_KIND) },
} as const);
