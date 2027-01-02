import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  buildContextReport,
  loadContextSources,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
} from '@build-once-spa/governance/context';
import type { ContextReport } from '../context/types.ts';
import type {
  AgenticCliEvent,
  AgenticCliFlags,
  AgenticCliResponse,
  CliEnvelopeOptions,
} from './types.ts';

/** Canonical CLI response/error envelope types emitted by `build-once-agentic` controllers. */
export const CLI_RESPONSE_TYPES = Object.freeze({
  OK: 'OK',
  USAGE_ERROR: 'USAGE_ERROR',
  FINDINGS: 'FINDINGS',
  UNKNOWN_COMMAND: 'UNKNOWN_COMMAND',
  NO_ELIGIBLE_TARGET: 'NO_ELIGIBLE_TARGET',
  INVALID_JSON: 'INVALID_JSON',
  PROTECTED_HARNESS_SETTINGS: 'PROTECTED_HARNESS_SETTINGS',
  EFFICIENCY_THRESHOLD_EXCEEDED: 'EFFICIENCY_THRESHOLD_EXCEEDED',
  EVAL_FAILED: 'EVAL_FAILED',
  INVALID_TELEMETRY_FIELD: 'INVALID_TELEMETRY_FIELD',
} as const);

/** Union of canonical CLI response/error envelope type codes. */
export type CliResponseType = (typeof CLI_RESPONSE_TYPES)[keyof typeof CLI_RESPONSE_TYPES];

/** Runtime type guard for canonical `CliResponseType` codes. */
export const isCliResponseType = (value: unknown): value is CliResponseType =>
  typeof value === 'string' && Object.values(CLI_RESPONSE_TYPES).some((code) => code === value);

/** Canonical CLI filter scope sentinel for multi-target commands (`--harness all`, `eval all`, etc.). */
export const CLI_FILTER_SCOPES = Object.freeze({
  ALL: 'all',
} as const);

/** Union of canonical CLI filter scope values. */
export type CliFilterScope = (typeof CLI_FILTER_SCOPES)[keyof typeof CLI_FILTER_SCOPES];

/** Runtime type guard for `CliFilterScope`. */
export const isCliFilterScope = (value: unknown): value is CliFilterScope =>
  typeof value === 'string' && value === CLI_FILTER_SCOPES.ALL;

/** Builds a uniform `AgenticCliResponse<T>` envelope from explicit status, type, and payload fields. */
export const createCliResponse = <T = unknown>(options: CliEnvelopeOptions<T>): AgenticCliResponse<T> => ({
  statusCode: options.statusCode,
  ok: options.ok,
  ...(options.exitCode === undefined ? {} : { exitCode: options.exitCode }),
  ...(options.rawText === undefined ? {} : { rawText: options.rawText }),
  body: {
    code: options.statusCode,
    type: options.type,
    message: options.message,
    ...(options.cause === undefined ? {} : { cause: options.cause }),
    ...(options.data === undefined ? {} : { data: options.data }),
  },
});

/** Builds a structured `200 OK` CLI response envelope. */
export const createCliOk = <T = unknown>(
  message: string,
  data?: T,
  options: { readonly rawText?: string; readonly exitCode?: number; readonly type?: string } = {},
): AgenticCliResponse<T> =>
  createCliResponse({
    statusCode: HTTP_STATUS.OK,
    ok: true,
    type: options.type ?? CLI_RESPONSE_TYPES.OK,
    message,
    ...(options.exitCode === undefined ? {} : { exitCode: options.exitCode }),
    ...(options.rawText === undefined ? {} : { rawText: options.rawText }),
    ...(data === undefined ? {} : { data }),
  });

/** Builds a structured CLI usage error (`400 USAGE_ERROR`, `exitCode: 2`) response envelope. */
export const createCliUsageError = (message: string): AgenticCliResponse =>
  createCliResponse({
    statusCode: HTTP_STATUS.BAD_REQUEST,
    ok: false,
    exitCode: 2,
    type: CLI_RESPONSE_TYPES.USAGE_ERROR,
    message,
  });

/** Builds a structured CLI error response envelope with explicit status, type, and exit code. */
export const createCliError = <T = unknown>(
  type: CliResponseType | string,
  message: string,
  options: { readonly statusCode?: number; readonly exitCode?: number; readonly rawText?: string; readonly data?: T } = {},
): AgenticCliResponse<T> =>
  createCliResponse({
    statusCode: options.statusCode ?? HTTP_STATUS.UNPROCESSABLE_ENTITY,
    ok: false,
    exitCode: options.exitCode ?? 1,
    type,
    message,
    ...(options.rawText === undefined ? {} : { rawText: options.rawText }),
    ...(options.data === undefined ? {} : { data: options.data }),
  });

/** Reads an optional non-empty string flag value from parsed CLI flags. */
export const getOptionalFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Creates a structured `200 OK` CLI response with optional raw text output. */
export const createOk = <T>(message: string, data: T, rawText?: string): AgenticCliResponse<T> => {
  return createCliOk(message, data, rawText === undefined ? {} : { rawText });
};

/** Creates a structured CLI error response with HTTP-style status and process exit code. */
export const createErr = (message: string, statusCode: number, exitCode: number, data?: unknown): AgenticCliResponse => {
  const type = statusCode === HTTP_STATUS.BAD_REQUEST ? CLI_RESPONSE_TYPES.USAGE_ERROR : CLI_RESPONSE_TYPES.FINDINGS;
  return createCliError(type, message, {
    statusCode,
    exitCode,
    ...(data === undefined ? {} : { data }),
  });
};

/** Builds the context size/budget report for `context check --report` / profile evaluation. */
export const buildContextReportForCli = async (
  event: AgenticCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>,
): Promise<ContextReport | null> => {
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) return null;

  const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const l0 = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin, settings.rules)), 'utf8');

  return buildContextReport(rootDir, settings, sources, l0);
};

/** Formats context findings compactly for default (non-JSON) CLI output. */
export const formatContextFindings = (findings: readonly { severity: string; code: string; path: string; message: string }[]): string => {
  if (findings.length === 0) return 'context check: 0 findings, 0 drift.';

  return findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`).join('\n');
};
