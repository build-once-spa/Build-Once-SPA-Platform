import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { redactText } from '#agentic/skills/miner/minerRedactor';
import type { SignalCandidate, SignalMiningOptions, SignalMiningReport } from './types.ts';

/** Default durable-rule signal keywords used when callers do not supply custom signals. */
export const DEFAULT_RULE_SIGNALS: readonly string[] = [
  'always',
  'never',
  'must',
  'should',
  'prefer',
  "don't",
  'do not',
  'instead',
  'invariant',
  'standard',
  'rule',
  'require',
  'make sure',
  'guard against',
];

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const resolveRowDate = (raw: unknown): string | undefined => {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return new Date(raw).toISOString().slice(0, 10);
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw.trim());
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  }
  return undefined;
};

const resolveRowText = (record: Record<string, unknown>): string | undefined => {
  for (const key of ['display', 'text', 'content', 'prompt']) {
    const val = record[key];
    if (typeof val === 'string' && val.trim().length > 0) return val;
  }
  return undefined;
};

const resolveRawJsonl = (options: SignalMiningOptions): string => {
  if (options.rawJsonl !== undefined) return options.rawJsonl;
  if (!options.inputPath) {
    throw new Error('Specify inputPath or rawJsonl for signal mining.');
  }
  if (!existsSync(options.inputPath)) {
    throw new Error(`Signal mining input file does not exist: ${options.inputPath}`);
  }
  return readFileSync(options.inputPath, 'utf8');
};

/**
 * Mines JSONL prompt history for durable-rule signals with injectable signal keywords,
 * malformed-JSON tolerance, and mandatory redaction by default (`RFC-004 §3.2`).
 */
export const mineSignalsFromJsonl = (options: SignalMiningOptions): SignalMiningReport => {
  const rawSignals = (options.signals ?? DEFAULT_RULE_SIGNALS).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (rawSignals.length === 0) {
    throw new Error('Signal mining requires at least one non-empty signal keyword.');
  }

  const raw = resolveRawJsonl(options);
  const shouldRedact = options.redact !== false;
  let scannedRows = 0;
  let skippedInvalidRows = 0;
  const candidates: SignalCandidate[] = [];

  for (const line of raw.split(/\r?\n/)) {
    if (line.trim() === '') continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      skippedInvalidRows += 1;
      continue;
    }

    if (!isRecord(parsed)) {
      skippedInvalidRows += 1;
      continue;
    }

    scannedRows += 1;
    const rawText = resolveRowText(parsed);
    const date = resolveRowDate(parsed['timestamp'] ?? parsed['createdAt']);
    if (!rawText || !date) continue;

    const cleanText = shouldRedact ? redactText(rawText).text : rawText;
    const lower = cleanText.toLowerCase();
    const matchedSignals = rawSignals.filter((sig) => lower.includes(sig));
    if (matchedSignals.length === 0) continue;

    candidates.push({ date, text: cleanText, matchedSignals });
  }

  const report: SignalMiningReport = {
    schemaVersion: '1.0',
    scannedRows,
    skippedInvalidRows,
    candidateCount: candidates.length,
    signals: rawSignals,
    candidates,
  };

  if (options.outputPath) {
    mkdirSync(dirname(options.outputPath), { recursive: true });
    writeFileSync(options.outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  return report;
};
