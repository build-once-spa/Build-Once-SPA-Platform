import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { delegateTask } from '#agentic/subagents/delegationEngine';
import { readRawSubagentsConfig } from '#agentic/subagents/readSubagentConfig';
import { normalizeSubagentHarnessId, validateSubagentsConfig } from '#agentic/subagents/subagentConfig';
import type { DelegateTaskResult } from '#agentic/subagents/types/delegation';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const USAGE =
  'Usage: build-once-agentic delegate --subagent <id> --objective <text> [--harness <agy|opencode|claude|codex|copilot>] [--root <dir>] [--config <path>] [--depth <n>] [--parent-session <id>] [--changed-paths <a,b>] [--checks <a,b>] [--constraints <a,b>] [--tools <a,b>] [--zone1-requested] [--model <id>] [--ledger <path>] [--dry-run] [--compact] [--json]';

const splitCsv = (raw: string | undefined): readonly string[] | undefined => {
  if (!raw) return undefined;
  const items = raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
  return items.length > 0 ? items : undefined;
};

const formatResult = (res: DelegateTaskResult, compact: boolean): string => {
  if (!res.ok) {
    return `DENIED ${res.code ?? 'DELEGATION_FAILED'}: ${res.message}`;
  }

  const env = res.envelope;
  const cmd = res.launchCommand;
  if (compact) {
    return `DELEGATE ${res.dryRun ? 'DRY_RUN' : 'OK'} subagent=${env?.subagentId ?? ''} harness=${env?.harness ?? ''} echo=${env?.contextEchoDigest ?? ''} bin=${cmd?.bin ?? ''}`;
  }

  return [
    `${res.dryRun ? 'DRY_RUN' : 'DELEGATED'} ${env?.subagentId ?? ''} -> ${env?.harness ?? ''} (echo=${env?.contextEchoDigest ?? ''})`,
    `Command: ${cmd ? `${cmd.bin} ${cmd.args.slice(0, 4).join(' ')}` : '(none)'}`,
    `Gates: ${Object.entries(res.gateOutcomes).map(([k, v]) => `${k}=${v}`).join(', ')}`,
  ].join('\n');
};

/** Handles `build-once-agentic delegate --subagent <id> --objective <text> [flags]`. */
export const handleAgenticDelegate = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const subagentId = getOptionalFlag(event.flags, 'subagent');
  const objective = getOptionalFlag(event.flags, 'objective');
  if (!subagentId || !objective) {
    return createErr(USAGE, HTTP_STATUS.BAD_REQUEST, 2);
  }

  const rootArg = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT);
  const rootDir = rootArg ? path.resolve(event.cwd, rootArg) : event.cwd;
  const configPath = getOptionalFlag(event.flags, 'config');

  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

  const rawHarness = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS);
  const harness = rawHarness ? normalizeSubagentHarnessId(rawHarness) : undefined;
  if (rawHarness && !harness) {
    return createErr(`Unsupported --harness "${rawHarness}". Expected: agy, opencode, claude, codex, copilot.`, HTTP_STATUS.BAD_REQUEST, 2);
  }

  const depthRaw = getOptionalFlag(event.flags, 'depth');
  const depth = depthRaw !== undefined ? Number(depthRaw) : undefined;
  if (depthRaw !== undefined && (!Number.isInteger(depth) || (depth ?? 0) < 0)) {
    return createErr(`Invalid --depth "${depthRaw}". Expected a non-negative integer.`, HTTP_STATUS.BAD_REQUEST, 2);
  }

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, configPath);
    const raw = await readRawSubagentsConfig(loaded.sourcePath);
    const validation = validateSubagentsConfig(raw.subagents, raw.delegation, { rootDir });
    if (!validation.ok) {
      return createErr('Subagent config validation failed', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, validation);
    }

    const parentSessionId = getOptionalFlag(event.flags, 'parent-session');
    const parentSubagentId = getOptionalFlag(event.flags, 'parent-subagent');
    const changedPaths = splitCsv(getOptionalFlag(event.flags, 'changed-paths'));

    const acceptanceChecks = splitCsv(getOptionalFlag(event.flags, 'checks'));
    const constraints = splitCsv(getOptionalFlag(event.flags, 'constraints'));
    const requestedTools = splitCsv(getOptionalFlag(event.flags, 'tools'));

    const modelId = getOptionalFlag(event.flags, 'model');
    const ledgerPath = getOptionalFlag(event.flags, 'ledger');
    const zone1Requested = Boolean(event.flags['zone1-requested']);

    const result = await delegateTask(
      {
        subagentId,
        objective,
        ...(harness ? { harness } : {}),
        ...(depth === undefined ? {} : { depth }),
        ...(parentSessionId ? { parentSessionId } : {}),
        ...(parentSubagentId ? { parentSubagentId } : {}),
        ...(changedPaths ? { changedPaths } : {}),
        ...(acceptanceChecks ? { acceptanceChecks } : {}),
        ...(constraints ? { constraints } : {}),
        ...(requestedTools ? { requestedTools } : {}),
        ...(zone1Requested ? { zone1Requested } : {}),
        ...(modelId ? { modelId } : {}),
        dryRun,
      },
      {
        rootDir,
        subagents: validation.subagents,
        delegation: validation.delegation,
        ...(ledgerPath ? { ledgerPath } : {}),
      },
    );

    const rendered = json ? undefined : formatResult(result, compact);
    if (!result.ok) {
      const err = createErr(result.message, HTTP_STATUS.FORBIDDEN, 1, result);
      return rendered === undefined ? err : { ...err, rawText: rendered };
    }

    return createOk(result.message, result, rendered);
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST, 2);
  }
};
