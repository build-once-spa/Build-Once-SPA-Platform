import { SophAttributionValidationError } from './sophConfig.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE, SOPH_LANGUAGE, isSophLanguage } from './sophLanguageRegistries.ts';
import { SOPH_ATTRIBUTION_KIND, SOPH_ATTRIBUTION_SCHEMA_VERSION } from './sophRegistries.ts';
import type { SophAttributionConfig, SophAttributionInput, SophChangeRecordInput } from './types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const requireNonEmptyString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new SophAttributionValidationError(`${field} must be a non-empty string.`);
  }
  return value.trim();
};

const parseFirstAuthorMap = (raw: unknown): Readonly<Record<string, string>> => {
  if (!isRecord(raw)) throw new SophAttributionValidationError('firstAuthorMap must be a JSON object.');

  const out: Record<string, string> = {};
  for (const [filePath, author] of Object.entries(raw)) {
    const cleanPath = requireNonEmptyString(filePath, 'firstAuthorMap key');
    out[cleanPath] = requireNonEmptyString(author, `firstAuthorMap["${cleanPath}"]`);
  }

  return Object.freeze(out);
};

const parseConfigOverride = (raw: unknown): Partial<SophAttributionConfig> => {
  if (!isRecord(raw)) {
    throw new SophAttributionValidationError('config must be an object.', SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG);
  }

  const out: Record<string, boolean | number> = {};

  for (const key of ['enabled', 'requireFirstAuthorForModified', 'failOnNetRegression'] as const) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== 'boolean') {
        throw new SophAttributionValidationError(`config.${key} must be a boolean.`, SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG);
      }
      out[key] = raw[key];
    }
  }

  for (const key of ['assistedPenaltyRate', 'editorRewardRate'] as const) {
    if (raw[key] !== undefined) {
      const val = raw[key];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new SophAttributionValidationError(`config.${key} must be a finite number.`, SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG);
      }
      out[key] = val;
    }
  }

  return out;
};

const parseChangeRecord = (entry: unknown, idx: number): SophChangeRecordInput => {
  if (!isRecord(entry)) throw new SophAttributionValidationError(`changes[${idx}] must be an object.`);

  const filePath = requireNonEmptyString(entry['filePath'], `changes[${idx}].filePath`);
  const authorId = requireNonEmptyString(entry['authorId'], `changes[${idx}].authorId`);

  if (entry['isNewFile'] !== undefined && typeof entry['isNewFile'] !== 'boolean') {
    throw new SophAttributionValidationError(`changes[${idx}].isNewFile must be a boolean.`);
  }
  if (entry['language'] !== undefined && !isSophLanguage(entry['language'])) {
    throw new SophAttributionValidationError(`changes[${idx}].language is not a valid SophLanguage.`);
  }

  if (entry['beforeContent'] !== undefined && typeof entry['beforeContent'] !== 'string') {
    throw new SophAttributionValidationError(`changes[${idx}].beforeContent must be a string.`);
  }
  if (entry['afterContent'] !== undefined && typeof entry['afterContent'] !== 'string') {
    throw new SophAttributionValidationError(`changes[${idx}].afterContent must be a string.`);
  }

  if (entry['sophDelta'] !== undefined && (typeof entry['sophDelta'] !== 'number' || !Number.isFinite(entry['sophDelta']))) {
    throw new SophAttributionValidationError(`changes[${idx}].sophDelta must be a finite number.`);
  }

  return {
    filePath,
    authorId,
    ...(entry['isNewFile'] !== undefined ? { isNewFile: entry['isNewFile'] } : {}),
    ...(entry['language'] !== undefined && isSophLanguage(entry['language']) ? { language: entry['language'] } : {}),
    ...(typeof entry['beforeContent'] === 'string' ? { beforeContent: entry['beforeContent'] } : {}),
    ...(typeof entry['afterContent'] === 'string' ? { afterContent: entry['afterContent'] } : {}),
    ...(typeof entry['sophDelta'] === 'number' ? { sophDelta: entry['sophDelta'] } : {}),
  };
};

/** Validates an untrusted JSON payload against the `SophAttributionInput` contract. */
export const validateSophAttributionInput = (raw: unknown): SophAttributionInput => {
  if (!isRecord(raw)) throw new SophAttributionValidationError('Sophistication attribution input must be a JSON object.');

  const schemaVersion = raw['schemaVersion'];
  if (schemaVersion !== undefined && schemaVersion !== SOPH_ATTRIBUTION_SCHEMA_VERSION) {
    throw new SophAttributionValidationError(
      `Unsupported schemaVersion "${String(schemaVersion)}"; expected "${SOPH_ATTRIBUTION_SCHEMA_VERSION}".`,
      SOPH_ATTRIBUTION_ERROR_CODE.UNSUPPORTED_SCHEMA,
    );
  }
  if (!Array.isArray(raw['changes'])) throw new SophAttributionValidationError('changes must be an array.');

  return {
    ...(schemaVersion === SOPH_ATTRIBUTION_SCHEMA_VERSION ? { schemaVersion } : {}),
    scope: requireNonEmptyString(raw['scope'], 'scope'),
    ...(raw['config'] !== undefined ? { config: parseConfigOverride(raw['config']) } : {}),
    firstAuthorMap: parseFirstAuthorMap(raw['firstAuthorMap']),
    changes: raw['changes'].map(parseChangeRecord),
  };
};

/** JSON Schema (Draft 2020-12) for serialized `SophAttributionReport` artifacts. */
export const SOPH_ATTRIBUTION_REPORT_JSON_SCHEMA = Object.freeze({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'SophAttributionReport',
  type: 'object',
  required: [
    'schemaVersion',
    'ok',
    'enabled',
    'scope',
    'config',
    'totals',
    'files',
    'authors',
  ],
  properties: {
    schemaVersion: { const: SOPH_ATTRIBUTION_SCHEMA_VERSION },
    ok: { type: 'boolean' },
    enabled: { type: 'boolean' },
    scope: { type: 'string', minLength: 1 },
    totals: {
      type: 'object',
      required: [
        'filesAnalyzed',
        'introducedCount',
        'ownModifiedCount',
        'otherModifiedCount',
        'netSophDelta',
        'totalAssistedPenalty',
        'totalEditorReward',
      ],
    },
  },
  $defs: {
    attributionKinds: Object.values(SOPH_ATTRIBUTION_KIND),
    languages: Object.values(SOPH_LANGUAGE),
    errorCodes: Object.values(SOPH_ATTRIBUTION_ERROR_CODE),
  },
} as const);
