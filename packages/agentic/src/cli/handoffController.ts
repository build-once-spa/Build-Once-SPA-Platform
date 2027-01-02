import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  buildHandoff,
  loadContextSources,
  resolveRfcPin,
  writeHandoff,
} from '@build-once-spa/governance/context';
import { buildMultiToolHandoff } from '../handoff/multiToolHandoff.ts';
import { HANDOFF_TOOL_ALIASES, isHandoffToolAlias } from '../handoff/toolSpecs.ts';
import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '../profiles/constants.ts';
import { evaluateContextProfile } from '../profiles/contextProfiles.ts';
import { measureL0Bytes } from './contextProfileHelper.ts';
import { handleHandoffVerifyEcho } from './helpers/handoffEchoAction.ts';
import { handleHandoffCheckAction, handleHandoffCheckpointAction } from './handlers/handoffLedgerCliAction.ts';
import { parseDataClassification, parseRoleTier } from './helpers/routeInputParsers.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from './contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const usageErr = (message: string): AgenticCliResponse => {
  return {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    ok: false,
    exitCode: 2,
    body: {
      code: HTTP_STATUS.BAD_REQUEST,
      type: CLI_RESPONSE_TYPES.USAGE_ERROR,
      message,
    },
  };
};

/** Handles `build-once-agentic handoff <check|checkpoint|--to ...>` (`#60`, `#650`, `RFC-006`). */
export const handleAgenticHandoff = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (sub === 'check') return handleHandoffCheckAction(event);
  if (sub === 'checkpoint') return handleHandoffCheckpointAction(event);

  const verifyEcho = getFlag(event.flags, 'verify-echo');
  const expectedDigest = getFlag(event.flags, 'expected-digest');
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

  if (verifyEcho !== undefined) {
    return handleHandoffVerifyEcho(verifyEcho, expectedDigest, json, compact);
  }

  const toFlag = getFlag(event.flags, 'to');
  if (!toFlag || !isHandoffToolAlias(toFlag)) {
    return usageErr(`Missing or invalid --to. Expected one of: ${HANDOFF_TOOL_ALIASES.join(', ')}.`);
  }

  const taskClassFlag = getFlag(event.flags, 'task-class') ?? 'code-and-unit-test';
  if (!isAgenticTaskClass(taskClassFlag)) {
    return usageErr(`Invalid --task-class "${taskClassFlag}". Expected: ${CANONICAL_TASK_CLASSES.join(', ')}.`);
  }

  const roleFlag = getFlag(event.flags, 'role') ?? 'executor';
  const roleTier = parseRoleTier(roleFlag);
  if (!roleTier) {
    return usageErr(`Invalid --role "${roleFlag}". Expected: planner, executor, mechanical.`);
  }

  const dataFlag = getFlag(event.flags, 'data') ?? 'public-oss';
  const dataClassification = parseDataClassification(dataFlag);
  if (!dataClassification) {
    return usageErr(`Invalid --data "${dataFlag}". Expected: public-oss, private-repo, restricted-local.`);
  }

  const rootDir = getFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT) ?? event.cwd;
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);
  const loaded = await event.services.loadGovernanceConfig(rootDir, getFlag(event.flags, 'config'));
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);

  let selectedModules: readonly string[] = [];
  if (sources) {
    const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
    const evaluated = evaluateContextProfile(taskClassFlag, sources, measureL0Bytes(sources, pin));
    selectedModules = evaluated.selectedModules;
  }

  const notesFlag = getFlag(event.flags, 'notes');
  const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
  if (notesPath && !fs.existsSync(notesPath)) return usageErr(`Notes file not found: ${notesFlag}`);

  const notes = notesPath ? fs.readFileSync(notesPath, 'utf8') : undefined;
  const now = event.services.now?.();
  const modelId = getFlag(event.flags, 'model');

  const ledgerMarkdown = await buildHandoff({
    rootDir,
    settings,
    sources,
    ...(notes !== undefined ? { notes } : {}),
    ...(now !== undefined ? { now } : {}),
    ...(event.services.handoffProbe !== undefined ? { probe: event.services.handoffProbe } : {}),
  });

  const outFlag = getFlag(event.flags, 'out');
  const handoffLedgerPath = outFlag ?? settings.handoff.path;
  const packet = buildMultiToolHandoff({
    to: toFlag,
    ...(modelId !== undefined ? { modelId } : {}),
    taskClass: taskClassFlag,
    roleTier,
    dataClassification,
    selectedModules,
    handoffLedgerPath,
    ledgerMarkdown,
  });

  if (!packet.ok) {
    const rawText = json ? undefined : (compact ? `BLOCKED ${toFlag} (${dataFlag}) -> ${packet.recommendedFailover?.id ?? 'none'}` : packet.message);
    return {
      statusCode: HTTP_STATUS.FORBIDDEN,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.FORBIDDEN,
        type: packet.errorCode,
        message: packet.message,
        data: packet,
      },
    };
  }

  if (!dryRun) {
    if (outFlag) {
      const resolved = path.resolve(rootDir, outFlag);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      fs.writeFileSync(resolved, ledgerMarkdown, 'utf8');
    } else {
      writeHandoff(rootDir, settings, ledgerMarkdown);
    }
  }

  const compactLine = `HANDOFF ${packet.tool.alias} (${packet.taskClass}/${packet.dataClassification}) echo=${packet.contextEchoDigest} mods=${packet.selectedModules.length} ledger=${dryRun ? 'dry-run' : handoffLedgerPath}`;
  const rawText = json ? undefined : (compact ? compactLine : packet.resumePrompt);

  return {
    statusCode: HTTP_STATUS.OK,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message: 'Multi-tool handoff prepared',
      data: { ...packet, dryRun },
    },
  };
};
