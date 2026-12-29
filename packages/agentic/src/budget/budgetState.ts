import fs from 'node:fs';
import path from 'node:path';
import { resolveAgenticProcessEnv } from '../config/defaults.ts';
import type { BudgetState, BudgetWindowExtension, BudgetWindowGrant } from './types.ts';

/** Default repository-relative JSON state path for the efficiency circuit breaker. */
export const DEFAULT_BUDGET_STATE_REL_PATH = '.ai/telemetry/budget-state.json';

const readNonNegNum = (map: ReadonlyMap<string, unknown>, key: string, fallback = 0): number => {
  const val = map.get(key);
  if (val === undefined) return fallback;
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
    throw new Error(`Invalid budget state field "${key}": expected non-negative finite number.`);
  }
  return val;
};

const toRecordMap = (value: unknown, label: string): ReadonlyMap<string, unknown> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Invalid ${label}: expected JSON object.`);
  }
  return new Map<string, unknown>(Object.entries(value));
};

const parseExt = (map: ReadonlyMap<string, unknown>): BudgetWindowExtension => {
  return {
    extraTokens: readNonNegNum(map, 'extraTokens', 0),
    extraUsd: readNonNegNum(map, 'extraUsd', 0),
    extraCalls: readNonNegNum(map, 'extraCalls', 0),
  };
};

const parseGrant = (raw: unknown, index: number): BudgetWindowGrant => {
  const entry = toRecordMap(raw, `grants[${index}]`);
  const grantedAt = entry.get('grantedAt');
  const reason = entry.get('reason');
  if (typeof grantedAt !== 'string' || typeof reason !== 'string') {
    throw new Error(`Invalid grants[${index}]: grantedAt and reason must be strings.`);
  }
  return { grantedAt, reason, ...parseExt(entry) };
};

const parseBudgetState = (raw: unknown): BudgetState => {
  const root = toRecordMap(raw, 'budget state');
  if (root.get('schemaVersion') !== '1.0') {
    throw new Error(`Unsupported budget state schemaVersion "${String(root.get('schemaVersion'))}".`);
  }
  const updatedAt = root.get('updatedAt');
  if (typeof updatedAt !== 'string') throw new Error('Invalid budget state: updatedAt must be an ISO timestamp string.');

  const counters = toRecordMap(root.get('counters'), 'counters');
  const ext = toRecordMap(root.get('windowExtension'), 'windowExtension');
  const grantsRaw = root.get('grants');

  return {
    schemaVersion: '1.0',
    updatedAt,
    counters: {
      tokens: readNonNegNum(counters, 'tokens', 0),
      usd: readNonNegNum(counters, 'usd', 0),
      transcriptBytes: readNonNegNum(counters, 'transcriptBytes', 0),
      toolCalls: readNonNegNum(counters, 'toolCalls', 0),
      consecutiveRetries: readNonNegNum(counters, 'consecutiveRetries', 0),
      subagentSpawns: readNonNegNum(counters, 'subagentSpawns', 0),
    },
    windowExtension: parseExt(ext),
    grants: Array.isArray(grantsRaw) ? grantsRaw.map((item, idx) => parseGrant(item, idx)) : [],
  };
};

/** Resolves the budget state JSON path (`explicitPath` > `AGENTIC_BUDGET_STATE_PATH` > `.ai/telemetry/budget-state.json`). */
export const resolveBudgetStatePath = (
  rootDir: string,
  explicitPath?: string,
  env: NodeJS.ProcessEnv = resolveAgenticProcessEnv(),
): string => {
  const chosen = explicitPath?.trim() || env['AGENTIC_BUDGET_STATE_PATH']?.trim() || DEFAULT_BUDGET_STATE_REL_PATH;
  return path.isAbsolute(chosen) ? chosen : path.resolve(rootDir, chosen);
};

/** Creates a fresh empty `BudgetState` (`schemaVersion: '1.0'`). */
export const createEmptyBudgetState = (now: () => Date = () => new Date()): BudgetState => {
  return {
    schemaVersion: '1.0',
    updatedAt: now().toISOString(),
    counters: { tokens: 0, usd: 0, transcriptBytes: 0, toolCalls: 0, consecutiveRetries: 0, subagentSpawns: 0 },
    windowExtension: { extraTokens: 0, extraUsd: 0, extraCalls: 0 },
    grants: [],
  };
};

/** Loads persisted `BudgetState` from `statePath`, returning a fresh empty state if absent. */
export const loadBudgetState = (statePath: string, options: { readonly now?: () => Date } = {}): BudgetState => {
  if (!fs.existsSync(statePath)) return createEmptyBudgetState(options.now);

  const parsed: unknown = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  return parseBudgetState(parsed);
};

/** Persists `BudgetState` as formatted JSON (`schemaVersion: '1.0'`), creating parent directories as needed. */
export const saveBudgetState = (statePath: string, state: BudgetState): void => {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
};

/** Grants an additive bounded window extension (`extraTokens`, `extraUsd`, `extraCalls`) and persists it. */
export const raiseBudgetWindow = (
  statePath: string,
  delta: Partial<BudgetWindowExtension> & { readonly reason?: string },
  options: { readonly now?: () => Date } = {},
): BudgetState => {
  const now = options.now ?? (() => new Date());
  const extraTokens = delta.extraTokens ?? 0;
  const extraUsd = delta.extraUsd ?? 0;
  const extraCalls = delta.extraCalls ?? 0;
  for (const [k, v] of [['extraTokens', extraTokens], ['extraUsd', extraUsd], ['extraCalls', extraCalls]] as const) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`Invalid ${k}: expected non-negative finite number.`);
  }
  if (extraTokens === 0 && extraUsd === 0 && extraCalls === 0) {
    throw new Error('Budget raise requires at least one positive delta (--add-tokens, --add-usd, or --add-calls).');
  }

  const current = loadBudgetState(statePath, { now });
  const timestamp = now().toISOString();
  const next: BudgetState = {
    schemaVersion: '1.0',
    updatedAt: timestamp,
    counters: current.counters,
    windowExtension: {
      extraTokens: current.windowExtension.extraTokens + extraTokens,
      extraUsd: Number((current.windowExtension.extraUsd + extraUsd).toFixed(8)),
      extraCalls: current.windowExtension.extraCalls + extraCalls,
    },
    grants: [
      ...current.grants,
      { grantedAt: timestamp, extraTokens, extraUsd, extraCalls, reason: delta.reason?.trim() || 'manual-raise' },
    ],
  };

  saveBudgetState(statePath, next);
  return next;
};

/** Resets persisted budget counters and window extensions to a clean baseline. */
export const resetBudgetState = (statePath: string, options: { readonly now?: () => Date } = {}): BudgetState => {
  const fresh = createEmptyBudgetState(options.now);
  saveBudgetState(statePath, fresh);
  return fresh;
};
