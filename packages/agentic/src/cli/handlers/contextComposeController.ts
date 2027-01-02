import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { composeContext } from '#agentic/compose/composeContext';
import { formatComposeSummary } from '#agentic/compose/composeVerify';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const readStrictPathFlag = (flags: AgenticCliFlags, key: string): { readonly ok: true; readonly value?: string } | { readonly ok: false; readonly error: string } => {
  const raw = flags[key];
  if (raw === undefined) return { ok: true };
  if (typeof raw !== 'string' || raw.trim().length === 0) return { ok: false, error: `--${key} requires a non-empty file path.` };
  return { ok: true, value: raw.trim() };
};

/** Handles `build-once-agentic context compose [--root <dir>] [--config <path>] [--out <file>] [--manifest <file>] [--dry-run] [--compact] [--json]`. */
export const handleContextComposeCommand = async (
  event: AgenticCliEvent,
  rootDir: string,
): Promise<AgenticCliResponse> => {
  const outFlag = readStrictPathFlag(event.flags, 'out');
  if (!outFlag.ok) return createErr(outFlag.error, HTTP_STATUS.BAD_REQUEST, 2);

  const manifestFlag = readStrictPathFlag(event.flags, 'manifest');
  if (!manifestFlag.ok) return createErr(manifestFlag.error, HTTP_STATUS.BAD_REQUEST, 2);

  const configPath = getOptionalFlag(event.flags, 'config');
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

  const result = await composeContext({
    rootDir,
    dryRun,
    loadGovernanceConfig: event.services.loadGovernanceConfig,
    ...(configPath === undefined ? {} : { configPath }),
    ...(outFlag.value === undefined ? {} : { out: outFlag.value }),
    ...(manifestFlag.value === undefined ? {} : { manifest: manifestFlag.value }),
    ...(event.services.contextManifestLoader === undefined ? {} : { loadManifest: event.services.contextManifestLoader }),
  });

  const rawText = json ? undefined : formatComposeSummary(result, compact);
  const payload = {
    outputPath: result.outputPath,
    manifestPath: result.manifestPath,
    written: result.written,
    dryRun: result.dryRun,
    manifest: result.manifest,
    verification: result.verification,
    ...(result.errorCode ? { errorCode: result.errorCode } : {}),
  };

  if (result.ok) return createOk('Context composed', payload, rawText);
  const failure = createErr(result.message, result.statusCode, result.exitCode, payload);
  return rawText === undefined ? failure : { ...failure, rawText };
};
