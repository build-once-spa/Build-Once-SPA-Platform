import fs from 'node:fs/promises';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { resolveEnvConfigFromAllowlist, scanAmbientProcessEnv, validateEnvConfigPayload } from '../config/configSecretsLoader.ts';
import { resolveDeployProcessEnv } from '../config/defaults.ts';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const parseCsvList = (raw: string | undefined): string[] => {
  if (!raw) return [];
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
};

const readJsonInput = async (
  cwd: string,
  fileFlag: string | undefined,
  jsonFlag: string | undefined,
): Promise<unknown> => {
  if (jsonFlag !== undefined) {
    return JSON.parse(jsonFlag);
  }
  if (fileFlag !== undefined) {
    const raw = await fs.readFile(path.resolve(cwd, fileFlag), 'utf8');
    return JSON.parse(raw);
  }
  throw new Error('Requires --file <path> or --json <payload>.');
};

const toStringEnvMap = (raw: unknown): Record<string, string | undefined> => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Environment file must contain a JSON object.');
  }
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null) continue;
    out[k] = String(v);
  }
  return out;
};

const handleValidate = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const fileFlag = getOptionalFlag(event.flags, 'file');
  const jsonFlag = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.JSON);
  const allowedKeys = parseCsvList(getOptionalFlag(event.flags, 'allowlist'));
  const requireSchemaVersion = event.flags['require-schema-version'] === true;

  const payload = await readJsonInput(event.cwd, fileFlag, jsonFlag);
  const result = validateEnvConfigPayload(payload, {
    ...(allowedKeys.length > 0 ? { allowedKeys } : {}),
    ...(requireSchemaVersion ? { requireSchemaVersion: true } : {}),
  });

  if (!result.valid) {
    return createFailedResponse('ConfigValidationError', result.errors.join('; '), HTTP_STATUS.BAD_REQUEST);
  }
  return createSuccessfulResponse('Validated runtime config payload', result);
};

const handleResolve = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const allowlist = parseCsvList(getOptionalFlag(event.flags, 'allowlist'));
  if (allowlist.length === 0) {
    return createFailedResponse('ValidationError', 'config resolve requires --allowlist <k1,k2>.', HTTP_STATUS.BAD_REQUEST);
  }

  const envFile = getOptionalFlag(event.flags, 'env-file');
  const envMap = envFile
    ? toStringEnvMap(await readJsonInput(event.cwd, envFile, undefined))
    : resolveDeployProcessEnv();

  const defaultsFlag = getOptionalFlag(event.flags, 'defaults');
  const defaults = defaultsFlag ? parseDefaultsRecord(defaultsFlag) : undefined;
  const requiredKeys = parseCsvList(getOptionalFlag(event.flags, 'required'));
  const environment = getOptionalFlag(event.flags, 'environment');

  const resolved = resolveEnvConfigFromAllowlist(envMap, allowlist, {
    ...(defaults ? { defaults } : {}),
    ...(requiredKeys.length > 0 ? { requiredKeys } : {}),
    ...(environment ? { environment } : {}),
  });

  if (event.flags['scan-ambient'] === true) {
    const ambientScan = scanAmbientProcessEnv(envMap, allowlist);
    return createSuccessfulResponse('Resolved allowlisted runtime config', { ...resolved, ambientScan });
  }

  return createSuccessfulResponse('Resolved allowlisted runtime config', resolved);
};

const parseDefaultsRecord = (jsonStr: string): Record<string, string> => {
  const parsed: unknown = JSON.parse(jsonStr);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('--defaults must be a flat JSON object.');
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    out[k] = String(v);
  }
  return out;
};

/**
 * CLI controller for `build-once-spa config <validate|resolve> [options]`.
 */
export const configController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const action = getOptionalFlag(event.flags, 'action');

  try {
    if (action === 'validate') return await handleValidate(event);
    if (action === 'resolve') return await handleResolve(event);

    return createFailedResponse(
      'ValidationError',
      'config requires subcommand "validate" or "resolve".',
      HTTP_STATUS.BAD_REQUEST,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return createFailedResponse('ConfigError', message, HTTP_STATUS.BAD_REQUEST, err instanceof Error ? err.cause : undefined);
  }
};
