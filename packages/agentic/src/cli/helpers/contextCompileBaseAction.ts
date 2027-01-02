import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  compileBaseContextFromManifest,
  type RfcManifestInput,
} from '@build-once-spa/governance/context';
import { resolveAgenticBaseContextDir } from '#agentic/context/baseContext';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const isHttpUrl = (value: string): boolean => value.startsWith('http://') || value.startsWith('https://');

const isRfcManifestInput = (value: unknown): value is RfcManifestInput => {
  if (typeof value !== 'object' || value === null) return false;
  return 'version' in value && 'rules' in value && typeof value.version === 'string' && Array.isArray(value.rules);
};

const loadManifestPayload = async (rootDir: string, manifestArg: string): Promise<unknown> => {
  if (isHttpUrl(manifestArg)) {
    const response = await fetch(manifestArg);
    if (!response.ok) {
      throw new Error(`Failed to fetch manifest from ${manifestArg}: HTTP ${response.status}`);
    }
    return response.json();
  }

  const resolved = path.isAbsolute(manifestArg) ? manifestArg : path.resolve(rootDir, manifestArg);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Manifest file not found: ${manifestArg}`);
  }
  return JSON.parse(fs.readFileSync(resolved, 'utf8'));
};

/** Handles `build-once-agentic context compile-base --manifest <path|url> [--out <dir>] [--dry-run]`. */
export const handleContextCompileBase = async (
  event: AgenticCliEvent,
  rootDir: string,
  dryRun: boolean,
  text: (v: string) => string | undefined,
): Promise<AgenticCliResponse> => {
  const manifestArg = getOptionalFlag(event.flags, 'manifest');
  if (!manifestArg) {
    return createErr(
      'Usage: build-once-agentic context compile-base --manifest <path|url> [--out <dir>] [--dry-run] [--json]',
      HTTP_STATUS.BAD_REQUEST,
      2,
    );
  }

  const outFlag = getOptionalFlag(event.flags, 'out');
  const outDir = outFlag ? path.resolve(rootDir, outFlag) : resolveAgenticBaseContextDir();
  const payload = await loadManifestPayload(rootDir, manifestArg);
  if (!isRfcManifestInput(payload)) {
    return createErr('Invalid rfc-manifest.json: expected `version` string and `rules` array.', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1);
  }

  const result = compileBaseContextFromManifest({ manifest: payload, outDir, dryRun });
  const summary = [
    `compiled ${result.ruleCount} rules (${result.version}) -> ${outDir}${dryRun ? ' [dry-run]' : ''}`,
    `sha256: ${result.sha256}`,
  ].join('\n');

  return createOk('Compiled base-context from rfc-manifest', result, text(summary));
};
