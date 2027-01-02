import type { AgentTargetSpec, CostClass } from '#agentic/router/types';
import {
  parseDataClassification,
  parseFreedomTier,
  parseRoleTier,
  toObjEntries,
} from './routeInputParsers.ts';

const parseCostClass = (val: unknown): CostClass | undefined => {
  switch (val) {
    case 'C0_LOCAL_FREE':
    case 'C1_HOSTED_FREE':
    case 'C2_SUBSCRIPTION_INCLUDED':
    case 'C3_PAYG_METERED':
      return val;
    default:
      return undefined;
  }
};

export const parseStringList = (val: unknown): string[] | undefined => {
  if (!Array.isArray(val)) return undefined;
  return val.filter((item): item is string => typeof item === 'string');
};

export const parseTargetSpec = (raw: unknown): AgentTargetSpec | null => {
  const m = toObjEntries(raw);
  if (!m) return null;

  const id = m.get('id');
  const label = m.get('label');
  const costClass = parseCostClass(m.get('costClass'));
  const freedomTier = typeof m.get('freedomTier') === 'string' ? parseFreedomTier(String(m.get('freedomTier'))) : null;

  const freedomScore = m.get('freedomScore');
  const quotaPoolId = m.get('quotaPoolId');
  const adOrTrainingFunded = m.get('adOrTrainingFunded');
  const offlineCapable = m.get('offlineCapable');

  const maxContextBytes = m.get('maxContextBytes');
  const capabilityScore = m.get('capabilityScore');
  const marginalUsdPerMtok = m.get('marginalUsdPerMtok');
  const cliHint = m.get('cliHint');

  if (
    typeof id !== 'string' || typeof label !== 'string' || !costClass || !freedomTier ||
    typeof freedomScore !== 'number' || typeof quotaPoolId !== 'string' ||
    typeof adOrTrainingFunded !== 'boolean' || typeof offlineCapable !== 'boolean' ||
    typeof maxContextBytes !== 'number' || typeof capabilityScore !== 'number' ||
    typeof marginalUsdPerMtok !== 'number' || typeof cliHint !== 'string'
  ) {
    return null;
  }

  const rolesRaw = m.get('supportedRoles');
  const supportedRoles = Array.isArray(rolesRaw)
    ? rolesRaw.flatMap((r) => {
      const p = typeof r === 'string' ? parseRoleTier(r) : null;
      return p ? [p] : [];
    })
    : [];

  const dataRaw = m.get('safeDataClasses');
  const safeDataClasses = Array.isArray(dataRaw)
    ? dataRaw.flatMap((d) => {
      const p = typeof d === 'string' ? parseDataClassification(d) : null;
      return p ? [p] : [];
    })
    : [];
  const blockedRegions = parseStringList(m.get('blockedRegions'));

  return {
    id, label, costClass, freedomTier, freedomScore, quotaPoolId, supportedRoles, safeDataClasses,
    adOrTrainingFunded, offlineCapable, maxContextBytes, capabilityScore, marginalUsdPerMtok, cliHint,
    ...(blockedRegions ? { blockedRegions } : {}),
  };
};
