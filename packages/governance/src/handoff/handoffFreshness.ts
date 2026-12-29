import fs from 'node:fs';
import path from 'node:path';

/** Freshness classification for a persisted handoff ledger. */
export type HandoffFreshnessStatus = 'fresh' | 'stale' | 'missing-timestamp' | 'absent';

/** Options accepted by `checkHandoffFreshness`. */
export interface HandoffFreshnessOptions {
  readonly rootDir: string;
  readonly handoffPath?: string;
  readonly staleHandoffHours?: number;
  readonly now?: Date;
}

/** Structured freshness report for a local handoff ledger (`RFC-006-HANDOFF-LEDGER`). */
export interface HandoffFreshnessReport {
  readonly ok: boolean;
  readonly status: HandoffFreshnessStatus;
  readonly ageHours?: number;
  readonly timestamp?: string;
  readonly violations: readonly string[];
}

const MS_PER_HOUR = 3_600_000;
const DEFAULT_STALE_HOURS = 48;
const TOP_LINE_SCAN_LIMIT = 20;
const TIMESTAMP_LINE_RE = /\b(?:generated|updated)\b[:\s]+(\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?)/i;

const parseLedgerTimestamp = (content: string): { readonly raw: string; readonly millis: number } | null => {
  const topLines = content.split('\n').slice(0, TOP_LINE_SCAN_LIMIT);

  for (const line of topLines) {
    const match = TIMESTAMP_LINE_RE.exec(line);
    const raw = match?.[1]?.trim();
    if (!raw) continue;

    const normalized = raw.includes(' ') ? raw.replace(' ', 'T') : raw;
    const millis = Date.parse(normalized);
    if (Number.isFinite(millis)) return { raw, millis };
  }

  return null;
};

/** Validates that a local `HANDOFF.md` ledger (when present) has a fresh timestamp within `staleHandoffHours`. */
export const checkHandoffFreshness = (options: HandoffFreshnessOptions): HandoffFreshnessReport => {
  const rawPath = options.handoffPath ?? 'HANDOFF.md';
  const fullPath = path.resolve(options.rootDir, rawPath);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return { ok: true, status: 'absent', violations: [] };
  }

  const relPath = path.relative(options.rootDir, fullPath).replace(/\\/g, '/') || rawPath;
  const content = fs.readFileSync(fullPath, 'utf8');
  const parsed = parseLedgerTimestamp(content);

  if (!parsed) {
    return {
      ok: false,
      status: 'missing-timestamp',
      violations: [`${relPath}:1: handoff ledger is missing a valid Generated or Updated ISO timestamp (RFC-006-HANDOFF-LEDGER)`],
    };
  }

  const now = options.now ?? new Date();
  const staleHours = options.staleHandoffHours ?? DEFAULT_STALE_HOURS;
  const ageHours = (now.getTime() - parsed.millis) / MS_PER_HOUR;

  if (ageHours > staleHours) {
    return {
      ok: false,
      status: 'stale',
      ageHours,
      timestamp: parsed.raw,
      violations: [
        `${relPath}:1: handoff ledger is stale (${ageHours.toFixed(1)}h > ${staleHours}h limit; timestamp ${parsed.raw}) (RFC-006-HANDOFF-LEDGER)`,
      ],
    };
  }

  return {
    ok: true,
    status: 'fresh',
    ageHours,
    timestamp: parsed.raw,
    violations: [],
  };
};
