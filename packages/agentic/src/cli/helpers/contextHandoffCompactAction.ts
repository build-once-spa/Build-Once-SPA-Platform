import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { compactHandoffLedger, type AiContextSettings } from '@build-once-spa/governance/context';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

/** Handles `build-once-agentic context handoff --compact [--max-bytes <n>]`. */
export const handleHandoffCompactAction = (
  event: AgenticCliEvent,
  rootDir: string,
  settings: AiContextSettings,
  dryRun: boolean,
  text: (v: string) => string | undefined,
): AgenticCliResponse => {
  const maxBytesRaw = getOptionalFlag(event.flags, 'max-bytes');
  const maxBytes = maxBytesRaw ? Number(maxBytesRaw) : undefined;
  if (maxBytes !== undefined && (!Number.isFinite(maxBytes) || maxBytes <= 0)) {
    return createErr('Invalid --max-bytes value; expected a positive integer.', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const result = compactHandoffLedger({
    rootDir,
    settings,
    dryRun,
    ...(maxBytes === undefined ? {} : { maxBytes }),
    ...(event.services.now ? { now: event.services.now() } : {}),
  });
  const summary = result.compacted
    ? `compacted ${result.archivedCount} entries -> ${result.archivePath} (${result.activeBytes} B active)`
    : `no compaction needed (${result.activeBytes} B active)`;
  return createOk('Handoff compact', result, text(summary));
};
