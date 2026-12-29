import fs from 'node:fs';
import path from 'node:path';
import type {
  AgentRoleTier,
  DataClassification,
  FreedomInput,
  FreedomTier,
  PoolQuotaStatus,
  QuotaPoolSnapshot,
  ResolvedAgentRoute,
} from '#agentic/router/types';

export const parseRoleTier = (raw: string | undefined): AgentRoleTier | null => {
  if (raw === 'planner' || raw === 'executor' || raw === 'mechanical') return raw;
  return null;
};

export const parseDataClassification = (raw: string | undefined): DataClassification | null => {
  if (raw === 'public-oss' || raw === 'private-repo' || raw === 'restricted-local') return raw;
  return null;
};

export const parseFreedomTier = (raw: string): FreedomTier | null => {
  switch (raw) {
    case 'F0_HEAVILY_GATED':
    case 'F1_MANAGED_COMMERCIAL':
    case 'F2_OPEN_ROUTED_API':
    case 'F3_SOVEREIGN_LOCAL':
      return raw;
    default:
      return null;
  }
};

export const parseFreedomFlag = (raw: string | undefined): FreedomInput | undefined | 'invalid' => {
  if (!raw) return undefined;
  const tier = parseFreedomTier(raw);
  if (tier) return tier;

  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 1) return 'invalid';

  return num;
};

export const readJsonArgUnknown = (raw: string | undefined, cwd: string): unknown => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);

  const resolved = path.resolve(cwd, trimmed);
  return JSON.parse(fs.readFileSync(resolved, 'utf8'));
};

export const toObjEntries = (value: unknown): ReadonlyMap<string, unknown> | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return new Map<string, unknown>(Object.entries(value));
};

export const parseQuotaPoolSnapshot = (raw: unknown): QuotaPoolSnapshot => {
  const root = toObjEntries(raw);
  if (!root) return { pools: {} };

  const poolsRaw = toObjEntries(root.get('pools'));
  const pools: Record<string, PoolQuotaStatus> = {};
  if (poolsRaw) {
    for (const [poolId, entryVal] of poolsRaw.entries()) {
      const entry = toObjEntries(entryVal);
      const remainingPct = entry?.get('remainingPct');
      if (!entry || typeof remainingPct !== 'number') continue;

      const exhaustedUntil = entry.get('exhaustedUntil');
      const remainingBudgetUsd = entry.get('remainingBudgetUsd');
      pools[poolId] = {
        remainingPct,
        ...(exhaustedUntil === null || typeof exhaustedUntil === 'string' || typeof exhaustedUntil === 'number'
          ? { exhaustedUntil }
          : {}),
        ...(typeof remainingBudgetUsd === 'number' ? { remainingBudgetUsd } : {}),
      };
    }
  }

  const nowVal = root.get('now');
  return {
    ...(typeof nowVal === 'string' || typeof nowVal === 'number' ? { now: nowVal } : {}),
    pools,
  };
};

export const formatRouteText = (route: ResolvedAgentRoute): string => {
  const lines: string[] = [route.rationale];
  if (route.selected) {
    lines.push(`CLI: ${route.selected.cliHint}`);
    lines.push(`Handoff required: ${route.handoffRequired ? 'yes (update HANDOFF.md)' : 'no'}`);
  }
  if (route.fallbacks.length > 0) lines.push(`Fallbacks: ${route.fallbacks.map((f) => f.id).join(', ')}`);
  if (route.optimizationAdvisory) lines.push(route.optimizationAdvisory.summary);
  if (route.rejected.length > 0) {
    lines.push(`Rejected (${route.rejected.length}): ${route.rejected.map((r) => `${r.targetId}=${r.code}`).join(', ')}`);
  }
  return lines.join('\n');
};

export const formatCompactRouteText = (route: ResolvedAgentRoute): string => {
  if (!route.ok || !route.selected) {
    return `NO_TARGET rejected=${route.rejected.length} (${route.rejected.map((r) => `${r.targetId}=${r.code}`).join(',')})`;
  }
  const adv = route.optimizationAdvisory ? ` | adv: ${route.optimizationAdvisory.summary}` : '';
  return `ROUTE ${route.selected.id} [${route.selected.costClass}/${route.selected.freedomTier}] cli="${route.selected.cliHint}" handoff=${route.handoffRequired ? 'yes' : 'no'}${adv}`;
};
