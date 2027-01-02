import type { FreedomInput, RoutingPolicy, RoutingPolicyOverride } from '#agentic/router/types';
import {
  parseFreedomTier,
  parseRoleTier,
  toObjEntries,
} from './routeInputParsers.ts';
import { parseStringList, parseTargetSpec } from './routeTargetParser.ts';

const parseFreedomInput = (val: unknown): FreedomInput | undefined => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFreedomTier(val) ?? undefined;
  return undefined;
};

const parseOverride = (raw: unknown): RoutingPolicyOverride | null => {
  const m = toObjEntries(raw);
  const matchMap = toObjEntries(m?.get('match'));
  if (!m || !matchMap) return null;

  const repo = matchMap.get('repo');
  const pathGlobs = parseStringList(matchMap.get('pathGlobs'));
  const taskClass = matchMap.get('taskClass');
  const roleRaw = matchMap.get('roleTier');
  const roleTier = typeof roleRaw === 'string' ? parseRoleTier(roleRaw) ?? undefined : undefined;

  const minFreedom = parseFreedomInput(m.get('minFreedom'));
  const freedomWeight = m.get('freedomWeight');
  const costWeight = m.get('costWeight');
  const capabilityWeight = m.get('capabilityWeight');

  const preferredTargetIds = parseStringList(m.get('preferredTargetIds'));
  const disabledTargetIds = parseStringList(m.get('disabledTargetIds'));
  const allowCopilotPrivateRepo = m.get('allowCopilotPrivateRepo');

  return {
    match: {
      ...(typeof repo === 'string' ? { repo } : {}),
      ...(pathGlobs ? { pathGlobs } : {}),
      ...(typeof taskClass === 'string' ? { taskClass } : {}),
      ...(roleTier ? { roleTier } : {}),
    },
    ...(minFreedom !== undefined ? { minFreedom } : {}),
    ...(typeof freedomWeight === 'number' ? { freedomWeight } : {}),
    ...(typeof costWeight === 'number' ? { costWeight } : {}),
    ...(typeof capabilityWeight === 'number' ? { capabilityWeight } : {}),
    ...(preferredTargetIds ? { preferredTargetIds } : {}),
    ...(disabledTargetIds ? { disabledTargetIds } : {}),
    ...(typeof allowCopilotPrivateRepo === 'boolean' ? { allowCopilotPrivateRepo } : {}),
  };
};

export const parseRoutingPolicy = (raw: unknown): RoutingPolicy | undefined => {
  const m = toObjEntries(raw);
  if (!m) return undefined;

  const targetsRaw = m.get('targets');
  const targets = Array.isArray(targetsRaw)
    ? targetsRaw.flatMap((item) => {
      const t = parseTargetSpec(item);
      return t ? [t] : [];
    })
    : undefined;

  const overridesRaw = m.get('overrides');
  const overrides = Array.isArray(overridesRaw)
    ? overridesRaw.flatMap((item) => {
      const o = parseOverride(item);
      return o ? [o] : [];
    })
    : undefined;

  const defaultMinFreedom = parseFreedomInput(m.get('defaultMinFreedom'));
  const failoverThresholdPct = m.get('failoverThresholdPct');
  const maxPaygUsdPerMtok = m.get('maxPaygUsdPerMtok');
  const freedomWeight = m.get('freedomWeight');

  const costWeight = m.get('costWeight');
  const capabilityWeight = m.get('capabilityWeight');
  const allowCopilotPrivateRepo = m.get('allowCopilotPrivateRepo');

  return {
    ...(targets ? { targets } : {}),
    ...(defaultMinFreedom !== undefined ? { defaultMinFreedom } : {}),
    ...(typeof failoverThresholdPct === 'number' ? { failoverThresholdPct } : {}),
    ...(typeof maxPaygUsdPerMtok === 'number' ? { maxPaygUsdPerMtok } : {}),
    ...(typeof freedomWeight === 'number' ? { freedomWeight } : {}),
    ...(typeof costWeight === 'number' ? { costWeight } : {}),
    ...(typeof capabilityWeight === 'number' ? { capabilityWeight } : {}),
    ...(typeof allowCopilotPrivateRepo === 'boolean' ? { allowCopilotPrivateRepo } : {}),
    ...(overrides ? { overrides } : {}),
  };
};
