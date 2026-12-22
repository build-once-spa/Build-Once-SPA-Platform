import {
  TelemetryValidationError,
  appendSessionTelemetry,
  evaluateTelemetryAdvisories,
  readSessionTelemetryLedger,
  renderSessionPrSummary,
  resolveTelemetryLedgerPath,
  summarizeSessionTelemetry,
  type TelemetryCostClassInput,
  type TelemetryGateStatus,
  type TelemetryTokenEvidence,
} from '../observability/index.ts';
import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '../profiles/index.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const SUBCOMMANDS = ['record', 'summary', 'pr-summary'] as const;

function getFlag(flags: AgenticCliFlags, key: string): string | undefined {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function parseOptionalNumber(flags: AgenticCliFlags, key: string): number | undefined {
  const raw = getFlag(flags, key);
  if (raw === undefined) return undefined;

  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid --${key} "${raw}" (expected a non-negative number).`);
  }

  return num;
}

function parseGatesFlag(raw: string | undefined): Readonly<Record<string, TelemetryGateStatus>> {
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
}

function errRes(statusCode: number, exitCode: number, type: string, message: string): AgenticCliResponse {
  return { statusCode, ok: false, exitCode, body: { code: statusCode, type, message } };
}

/** Handles `build-once-agentic observe <record|summary|pr-summary> [flags]`. */
export async function handleAgenticObserve(event: AgenticCliEvent): Promise<AgenticCliResponse> {
  const sub = event.args?.[0];
  if (!sub || !(SUBCOMMANDS as readonly string[]).includes(sub)) {
    return errRes(400, 2, 'USAGE_ERROR', `Usage: build-once-agentic observe <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags['json']);
  const ledgerPath = resolveTelemetryLedgerPath(event.cwd, getFlag(event.flags, 'ledger'));

  try {
    if (sub === 'record') {
      const repo = getFlag(event.flags, 'repo');
      const taskClass = getFlag(event.flags, 'task-class');
      const toolId = getFlag(event.flags, 'tool');
      const modelId = getFlag(event.flags, 'model');
      const costClass = getFlag(event.flags, 'cost-class');
      if (!repo || !taskClass || !toolId || !modelId || !costClass) {
        return errRes(400, 2, 'USAGE_ERROR', 'Missing required flags: --repo, --task-class, --tool, --model, --cost-class.');
      }

      if (!isAgenticTaskClass(taskClass)) {
        return errRes(400, 2, 'USAGE_ERROR', `Invalid --task-class "${taskClass}". Expected: ${CANONICAL_TASK_CLASSES.join(', ')}.`);
      }

      const tokenEvidenceRaw = getFlag(event.flags, 'token-evidence');
      const tokenEvidence = tokenEvidenceRaw === 'measured' || tokenEvidenceRaw === 'estimated' ? (tokenEvidenceRaw as TelemetryTokenEvidence) : undefined;
      if (tokenEvidenceRaw && !tokenEvidence) {
        return errRes(400, 2, 'USAGE_ERROR', 'Invalid --token-evidence (expected measured|estimated).');
      }

      const toolsRaw = getFlag(event.flags, 'tools');
      const result = appendSessionTelemetry(
        {
          ...(getFlag(event.flags, 'session-id') ? { sessionId: getFlag(event.flags, 'session-id') } : {}),
          repo,
          taskClass,
          toolId,
          modelId,
          costClass: costClass as TelemetryCostClassInput,
          toolsUsed: toolsRaw ? toolsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
          filesTouchedCount: parseOptionalNumber(event.flags, 'files') ?? 0,
          commandsRunCount: parseOptionalNumber(event.flags, 'commands') ?? 0,
          gateOutcomes: parseGatesFlag(getFlag(event.flags, 'gates')),
          handbackCount: parseOptionalNumber(event.flags, 'handbacks') ?? 0,
          ...(tokenEvidence ? { tokenEvidence } : {}),
          ...(parseOptionalNumber(event.flags, 'input-tokens') !== undefined ? { estimatedInputTokens: parseOptionalNumber(event.flags, 'input-tokens') } : {}),
          ...(parseOptionalNumber(event.flags, 'output-tokens') !== undefined ? { estimatedOutputTokens: parseOptionalNumber(event.flags, 'output-tokens') } : {}),
          ...(parseOptionalNumber(event.flags, 'usd') !== undefined ? { estimatedUsd: parseOptionalNumber(event.flags, 'usd') } : {}),
          ...(parseOptionalNumber(event.flags, 'duration-ms') !== undefined ? { durationMs: parseOptionalNumber(event.flags, 'duration-ms') } : {}),
        },
        { rootDir: event.cwd, ledgerPath, dryRun: Boolean(event.flags['dry-run']), ...(event.services.now ? { now: event.services.now } : {}) },
      );

      const rawText = json ? undefined : `Recorded session ${result.record.sessionId} (${result.record.costClass}) -> ${result.ledgerPath}`;
      return { statusCode: 200, ok: true, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Session recorded', data: result } };
    }

    const repoFilter = getFlag(event.flags, 'repo');
    const allRecords = readSessionTelemetryLedger(ledgerPath);
    const records = repoFilter ? allRecords.filter((r) => r.repo === repoFilter) : allRecords;

    if (sub === 'summary') {
      const summary = summarizeSessionTelemetry(records);
      const agyRemainingPct = parseOptionalNumber(event.flags, 'agy-remaining-pct');
      const advisories = evaluateTelemetryAdvisories(records, {
        ...(agyRemainingPct === undefined ? {} : { agyRemainingPct }),
      });

      const compact = Boolean(event.flags['compact']);
      const advLine = advisories.length > 0
        ? ` | ADV[${advisories.length}]: ${advisories.map((a) => `${a.code} (${a.evidence}) -> ${a.recommendation}`).join(' ; ')}`
        : '';

      const baseLine = compact
        ? `OBSERVE sessions=${summary.sessionCount} usd=$${summary.totalEstimatedUsd.toFixed(4)} files=${summary.totalFilesTouched} handbacks=${summary.totalHandbacks}${advLine}`
        : [
            `Sessions: ${summary.sessionCount} · USD: $${summary.totalEstimatedUsd.toFixed(4)} · Files: ${summary.totalFilesTouched} · Handbacks: ${summary.totalHandbacks}`,
            ...advisories.map((a) => `ADVISORY [${a.code}]: ${a.evidence} ${a.recommendation}`),
          ].join('\n');
      const rawText = json ? undefined : baseLine;

      return { statusCode: 200, ok: true, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Telemetry summary', data: { ledgerPath, summary, advisories } } };
    }

    const sessionId = getFlag(event.flags, 'session-id');
    const lastN = parseOptionalNumber(event.flags, 'last');
    const selected = sessionId ? records.filter((r) => r.sessionId === sessionId) : records.slice(-(lastN ?? 1));
    if (selected.length === 0) {
      return errRes(404, 1, 'NO_SESSIONS_FOUND', 'No matching session telemetry records found.');
    }

    const markdown = renderSessionPrSummary(selected);
    return { statusCode: 200, ok: true, ...(json ? {} : { rawText: markdown }), body: { code: 200, type: 'OK', message: 'PR summary rendered', data: { markdown, sessions: selected } } };
  } catch (err: unknown) {
    if (err instanceof TelemetryValidationError) return errRes(422, 1, err.code, err.message);
    return errRes(400, 2, 'USAGE_ERROR', err instanceof Error ? err.message : String(err));
  }
}
