import { CURRENCY_TOKEN } from '#agentic/constants/atomicTokens';
import type { BudgetState, BudgetWindowExtension, BudgetWindowGrant } from './types.ts';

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

/** Parses and validates a raw JSON object as a `BudgetState` (`schemaVersion: '1.0'`). */
export const parseBudgetState = (raw: unknown): BudgetState => {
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
      usd: readNonNegNum(counters, CURRENCY_TOKEN.USD, 0),
      transcriptBytes: readNonNegNum(counters, 'transcriptBytes', 0),
      toolCalls: readNonNegNum(counters, 'toolCalls', 0),
      consecutiveRetries: readNonNegNum(counters, 'consecutiveRetries', 0),
      subagentSpawns: readNonNegNum(counters, 'subagentSpawns', 0),
    },
    windowExtension: parseExt(ext),
    grants: Array.isArray(grantsRaw) ? grantsRaw.map((item, idx) => parseGrant(item, idx)) : [],
  };
};
