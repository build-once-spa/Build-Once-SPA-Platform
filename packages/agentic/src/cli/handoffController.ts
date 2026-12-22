import fs from 'node:fs';
import path from 'node:path';
import {
  buildHandoff,
  loadContextSources,
  resolveRfcPin,
  writeHandoff,
} from '../context/index.ts';
import {
  HANDOFF_TOOL_ALIASES,
  buildMultiToolHandoff,
  isHandoffToolAlias,
  verifyContextEcho,
} from '../handoff/index.ts';
import {
  CANONICAL_TASK_CLASSES,
  evaluateContextProfile,
  isAgenticTaskClass,
  type AgenticTaskClass,
} from '../profiles/index.ts';
import type { AgentRoleTier, DataClassification } from '../router/index.ts';
import { measureL0Bytes } from './contextProfileHelper.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const VALID_ROLES: readonly AgentRoleTier[] = ['planner', 'executor', 'mechanical'];
const VALID_DATA: readonly DataClassification[] = ['public-oss', 'private-repo', 'restricted-local'];

function getFlag(flags: AgenticCliFlags, key: string): string | undefined {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function usageErr(message: string): AgenticCliResponse {
  return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message } };
}

/** Handles `build-once-agentic handoff --to <tool> [flags]` (`#60`, `RFC-006 §2.4`). */
export async function handleAgenticHandoff(event: AgenticCliEvent): Promise<AgenticCliResponse> {
  const verifyEcho = getFlag(event.flags, 'verify-echo');
  const expectedDigest = getFlag(event.flags, 'expected-digest');
  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);

  if (verifyEcho !== undefined) {
    if (!expectedDigest) return usageErr('--verify-echo requires --expected-digest <12-char-hex>.');

    const check = verifyContextEcho(verifyEcho, expectedDigest);
    const rawText = json ? undefined : (compact ? `${check.ok ? 'PASS' : 'FAIL'} ${check.message}` : check.message);
    if (!check.ok) {
      return {
        statusCode: 422,
        ok: false,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 422, type: 'CONTEXT_ECHO_MISMATCH', message: check.message, data: check },
      };
    }

    return {
      statusCode: 200,
      ok: true,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: 'OK', message: check.message, data: check },
    };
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
  if (!(VALID_ROLES as readonly string[]).includes(roleFlag)) {
    return usageErr(`Invalid --role "${roleFlag}". Expected: ${VALID_ROLES.join(', ')}.`);
  }

  const dataFlag = getFlag(event.flags, 'data') ?? 'public-oss';
  if (!(VALID_DATA as readonly string[]).includes(dataFlag)) {
    return usageErr(`Invalid --data "${dataFlag}". Expected: ${VALID_DATA.join(', ')}.`);
  }

  const rootDir = getFlag(event.flags, 'root') ?? event.cwd;
  const dryRun = Boolean(event.flags['dry-run']);
  const loaded = await event.services.loadGovernanceConfig(rootDir, getFlag(event.flags, 'config'));
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);

  let selectedModules: readonly string[] = [];
  if (sources) {
    const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
    const evaluated = evaluateContextProfile(taskClassFlag as AgenticTaskClass, sources, measureL0Bytes(sources, pin));
    selectedModules = evaluated.selectedModules;
  }

  const notesFlag = getFlag(event.flags, 'notes');
  const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
  if (notesPath && !fs.existsSync(notesPath)) return usageErr(`Notes file not found: ${notesFlag}`);

  const ledgerMarkdown = await buildHandoff({
    rootDir,
    settings,
    sources,
    notes: notesPath ? fs.readFileSync(notesPath, 'utf8') : undefined,
    now: event.services.now?.(),
    probe: event.services.handoffProbe,
  });

  const outFlag = getFlag(event.flags, 'out');
  const handoffLedgerPath = outFlag ?? settings.handoff.path;
  const packet = buildMultiToolHandoff({
    to: toFlag,
    modelId: getFlag(event.flags, 'model'),
    taskClass: taskClassFlag,
    roleTier: roleFlag as AgentRoleTier,
    dataClassification: dataFlag as DataClassification,
    selectedModules,
    handoffLedgerPath,
    ledgerMarkdown,
  });

  if (!packet.ok) {
    const rawText = json ? undefined : (compact ? `BLOCKED ${toFlag} (${dataFlag}) -> ${packet.recommendedFailover?.id ?? 'none'}` : packet.message);
    return {
      statusCode: 403,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 403, type: packet.errorCode, message: packet.message, data: packet },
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
    statusCode: 200,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: { code: 200, type: 'OK', message: 'Multi-tool handoff prepared', data: { ...packet, dryRun } },
  };
}
