import { appendSessionTelemetry } from '#agentic/observability/telemetryLedger';
import { normalizeTelemetryCostClass } from '#agentic/observability/telemetryValidator';
import type { TelemetryGateStatus, TelemetryTokenEvidence } from '#agentic/observability/types';
import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '#agentic/profiles/constants';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

export const parseOptionalNonNegNumber = (flags: AgenticCliFlags, key: string): number | undefined => {
  const raw = getFlag(flags, key);
  if (raw === undefined) return undefined;

  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid --${key} "${raw}" (expected a non-negative number).`);
  }

  return num;
};

const parseGatesFlag = (raw: string | undefined): Readonly<Record<string, TelemetryGateStatus>> => {
  if (!raw) return {};

  const outcomes: Record<string, TelemetryGateStatus> = {};
  for (const entry of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const [name, status] = entry.split('=');
    if (!name || (status !== 'pass' && status !== 'fail' && status !== 'skip')) {
      throw new Error(`Invalid --gates entry "${entry}" (expected key=pass|fail|skip).`);
    }

    outcomes[name.trim()] = status;
  }

  return outcomes;
};

export const handleObserveRecordSubcommand = (
  event: AgenticCliEvent,
  ledgerPath: string,
  json: boolean,
): AgenticCliResponse => {
  const repo = getFlag(event.flags, 'repo');
  const taskClass = getFlag(event.flags, 'task-class');
  const toolId = getFlag(event.flags, 'tool');
  const modelId = getFlag(event.flags, 'model');
  const costClassRaw = getFlag(event.flags, 'cost-class');

  if (!repo || !taskClass || !toolId || !modelId || !costClassRaw) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Missing required flags: --repo, --task-class, --tool, --model, --cost-class.' },
    };
  }

  if (!isAgenticTaskClass(taskClass)) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: `Invalid --task-class "${taskClass}". Expected: ${CANONICAL_TASK_CLASSES.join(', ')}.` },
    };
  }

  const costClass = normalizeTelemetryCostClass(costClassRaw);
  if (!costClass) {
    return {
      statusCode: 422,
      ok: false,
      exitCode: 1,
      body: { code: 422, type: 'INVALID_TELEMETRY_FIELD', message: `Invalid costClass "${costClassRaw}". Expected C0..C3.` },
    };
  }

  const tokenEvidenceRaw = getFlag(event.flags, 'token-evidence');
  const tokenEvidence: TelemetryTokenEvidence | undefined =
    tokenEvidenceRaw === 'measured' || tokenEvidenceRaw === 'estimated' ? tokenEvidenceRaw : undefined;
  if (tokenEvidenceRaw && !tokenEvidence) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Invalid --token-evidence (expected measured|estimated).' },
    };
  }

  const sessionId = getFlag(event.flags, 'session-id');
  const toolsRaw = getFlag(event.flags, 'tools');
  const inputTokens = parseOptionalNonNegNumber(event.flags, 'input-tokens');
  const outputTokens = parseOptionalNonNegNumber(event.flags, 'output-tokens');
  const usd = parseOptionalNonNegNumber(event.flags, 'usd');
  const durationMs = parseOptionalNonNegNumber(event.flags, 'duration-ms');

  const result = appendSessionTelemetry(
    {
      ...(sessionId !== undefined ? { sessionId } : {}),
      repo,
      taskClass,
      toolId,
      modelId,
      costClass,
      toolsUsed: toolsRaw ? toolsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
      filesTouchedCount: parseOptionalNonNegNumber(event.flags, 'files') ?? 0,
      commandsRunCount: parseOptionalNonNegNumber(event.flags, 'commands') ?? 0,
      gateOutcomes: parseGatesFlag(getFlag(event.flags, 'gates')),
      handbackCount: parseOptionalNonNegNumber(event.flags, 'handbacks') ?? 0,
      ...(tokenEvidence ? { tokenEvidence } : {}),
      ...(inputTokens !== undefined ? { estimatedInputTokens: inputTokens } : {}),
      ...(outputTokens !== undefined ? { estimatedOutputTokens: outputTokens } : {}),
      ...(usd !== undefined ? { estimatedUsd: usd } : {}),
      ...(durationMs !== undefined ? { durationMs } : {}),
    },
    { rootDir: event.cwd, ledgerPath, dryRun: Boolean(event.flags['dry-run']), ...(event.services.now ? { now: event.services.now } : {}) },
  );

  const rawText = json ? undefined : `Recorded session ${result.record.sessionId} (${result.record.costClass}) -> ${result.ledgerPath}`;
  return { statusCode: 200, ok: true, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Session recorded', data: result } };
};
