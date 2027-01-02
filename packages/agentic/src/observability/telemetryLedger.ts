import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TELEMETRY_LEDGER_REL_PATH,
  resolveAgenticProcessEnv,
} from '../config/defaults.ts';
import { parseSessionTelemetryInput } from './telemetryParser.ts';
import type {
  SessionTelemetryInput,
  SessionTelemetryRecord,
  SessionTelemetrySummary,
  TelemetryCostClass,
} from './types.ts';
import { buildSessionTelemetryRecord } from './telemetryValidator.ts';

export { DEFAULT_TELEMETRY_LEDGER_REL_PATH };

/** Resolves the session ledger path (`--ledger` > `AGENTIC_TELEMETRY_PATH` > `.ai/telemetry/sessions.jsonl`). */
export const resolveTelemetryLedgerPath = (
  rootDir: string,
  explicitPath?: string,
  env: NodeJS.ProcessEnv = resolveAgenticProcessEnv(),
): string => {
  const chosen = explicitPath?.trim() || env['AGENTIC_TELEMETRY_PATH']?.trim() || DEFAULT_TELEMETRY_LEDGER_REL_PATH;
  return path.isAbsolute(chosen) ? chosen : path.resolve(rootDir, chosen);
};

/** Validates and appends one structured JSONL session telemetry record to the local ledger. */
export const appendSessionTelemetry = (
  input: SessionTelemetryInput,
  options: {
    readonly rootDir?: string;
    readonly ledgerPath?: string;
    readonly env?: NodeJS.ProcessEnv;
    readonly dryRun?: boolean;
    readonly now?: () => Date;
    readonly idFactory?: () => string;
  } = {},
): { readonly record: SessionTelemetryRecord; readonly ledgerPath: string } => {
  const record = buildSessionTelemetryRecord(input, {
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.idFactory === undefined ? {} : { idFactory: options.idFactory }),
  });
  const ledgerPath = resolveTelemetryLedgerPath(options.rootDir ?? process.cwd(), options.ledgerPath, options.env);

  if (!options.dryRun) {
    fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
    fs.appendFileSync(ledgerPath, `${JSON.stringify(record)}\n`, 'utf8');
  }

  return { record, ledgerPath };
};

/** Reads and validates all JSONL session telemetry records from a ledger file (`[]` when absent). */
export const readSessionTelemetryLedger = (ledgerPath: string): readonly SessionTelemetryRecord[] => {
  if (!fs.existsSync(ledgerPath)) return [];

  const lines = fs
    .readFileSync(ledgerPath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map((line) => buildSessionTelemetryRecord(parseSessionTelemetryInput(line)));
};

/** Aggregates cost-class distribution, footprint, tokens, USD, and gate outcomes across sessions. */
export const summarizeSessionTelemetry = (
  records: readonly SessionTelemetryRecord[],
): SessionTelemetrySummary => {
  const byCostClass: Record<TelemetryCostClass, number> = {
    C0: 0,
    C1: 0,
    C2: 0,
    C3: 0,
  };
  let totalFilesTouched = 0;
  let totalCommandsRun = 0;
  let totalHandbacks = 0;
  let totalEstimatedUsd = 0;

  let measuredTokensTotal = 0;
  let estimatedTokensTotal = 0;
  let totalDurationMs = 0;
  let allGatesPassedCount = 0;

  for (const r of records) {
    byCostClass[r.costClass] += 1;
    totalFilesTouched += r.filesTouchedCount;
    totalCommandsRun += r.commandsRunCount;
    totalHandbacks += r.handbackCount;
    totalEstimatedUsd += r.estimatedUsd ?? 0;
    totalDurationMs += r.durationMs ?? 0;

    const tokens = (r.estimatedInputTokens ?? 0) + (r.estimatedOutputTokens ?? 0);
    if (r.tokenEvidence === 'measured') measuredTokensTotal += tokens;
    else estimatedTokensTotal += tokens;

    const statuses = Object.values(r.gateOutcomes);
    if (statuses.length > 0 && statuses.every((s) => s === 'pass')) allGatesPassedCount += 1;
  }

  return {
    sessionCount: records.length,
    byCostClass,
    totalFilesTouched,
    totalCommandsRun,
    totalHandbacks,
    totalEstimatedUsd: Number(totalEstimatedUsd.toFixed(6)),
    measuredTokensTotal,
    estimatedTokensTotal,
    totalDurationMs,
    allGatesPassedCount,
  };
};

const formatDuration = (ms: number | undefined): string => {
  if (ms === undefined) return 'n/a';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
};

/** Renders the concise 3-line Markdown PR summary block specified in `RFC-007 Chapter 02 §4.3`. */
export const renderSessionPrSummary = (
  target: SessionTelemetryRecord | readonly SessionTelemetryRecord[],
): string => {
  const list: readonly SessionTelemetryRecord[] = Array.isArray(target) ? target : [target];
  const latest = list[list.length - 1];
  if (!latest) return '- **Agent Session Telemetry:** No sessions recorded.';

  const summary = summarizeSessionTelemetry(list);
  const gates = Object.entries(latest.gateOutcomes)
    .map(([k, v]) => `\`${k}=${v}\``)
    .join(', ');
  const tools = latest.toolsUsed.slice(0, 5).map((t: string) => `\`${t}\``).join(', ');
  const totalTokens = summary.measuredTokensTotal + summary.estimatedTokensTotal;
  const tokenTag = summary.measuredTokensTotal > 0 && summary.estimatedTokensTotal === 0 ? 'measured' : 'estimated';
  const sessionSuffix = list.length > 1 ? ` · ${list.length} sessions` : '';

  return [
    `- **Agent Session Telemetry:** \`${latest.toolId}\` / \`${latest.modelId}\` (\`${latest.costClass}\`, task: \`${latest.taskClass}\`${sessionSuffix})`,
    `- **Verification Gates:** ${gates || 'none recorded'} · **Tools:** ${latest.toolsUsed.length}${tools ? ` (${tools})` : ''}`,
    `- **Footprint & Cost:** ${summary.totalFilesTouched} files · ${summary.totalCommandsRun} cmds · ${summary.totalHandbacks} handbacks · ${totalTokens} tok (${tokenTag}) · $${summary.totalEstimatedUsd.toFixed(4)} · ${formatDuration(summary.totalDurationMs > 0 ? summary.totalDurationMs : latest.durationMs)}`,
  ].join('\n');
};
