import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_JSON_ERROR } from '#agentic/constants/atomicTokens';
import { isPlainJsonRecord } from './jsonDotPath.ts';
import type { JsonConfigObject, ReadonlyJsonConfigObject, VerbosityLevel } from './types.ts';

/** Type guard validating whether `value` is a supported `VerbosityLevel`. */
export const isVerbosityLevel = (value: unknown): value is VerbosityLevel => {
  return value === 'low' || value === 'medium' || value === 'high';
};

/** Reads and parses a JSON config file, distinguishing missing files from invalid JSON objects. */
export const readJsonConfigObject = (
  configPath: string,
): { readonly status: 'ok'; readonly data: JsonConfigObject } | { readonly status: 'missing' } | { readonly status: 'invalid-json'; readonly error: string } => {
  if (!fs.existsSync(configPath)) {
    return { status: 'missing' };
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainJsonRecord(parsed)) {
      return { status: CONFIG_JSON_ERROR.INVALID_JSON, error: `Expected JSON object at ${configPath}.` };
    }
    return { status: 'ok', data: parsed };
  } catch (err: unknown) {
    return { status: CONFIG_JSON_ERROR.INVALID_JSON, error: err instanceof Error ? err.message : String(err) };
  }
};

/** Atomically writes a JSON config object via a same-directory temp file and rename. */
export const writeJsonConfigAtomic = (configPath: string, data: ReadonlyJsonConfigObject): void => {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);

  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(tmpPath, configPath);
  } catch (err: unknown) {
    if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
    throw err;
  }
};
