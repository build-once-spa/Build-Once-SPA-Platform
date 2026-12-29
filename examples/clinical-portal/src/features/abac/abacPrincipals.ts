import type { AbacPrincipalProfile } from './types.ts';

/** Control-plane principals spanning Sky-High Super-Admin down to isolated site/group/role scopes. */
export const ABAC_PRINCIPALS: ReadonlyArray<AbacPrincipalProfile> = Object.freeze([
  {
    id: 'super-admin',
    label: 'Control-Plane Super-Admin (All Sites)',
    siteId: '*',
    group: 'platform-security-ops',
    role: 'super-admin',
    allowedLeadingKeys: ['TENANT#*'],
    canWrite: true,
    canApprove: true,
    summary: 'Break-glass control-plane view across every site, group, and partition key.',
  },
  {
    id: 'north-admin',
    label: 'Northshore Site Admin',
    siteId: 'hospital-north',
    group: 'clinical-admin',
    role: 'site-admin',
    allowedLeadingKeys: ['TENANT#hospital-north'],
    canWrite: true,
    canApprove: true,
    summary: 'Read, create, and approve cases strictly inside PK = TENANT#hospital-north.',
  },
  {
    id: 'north-coord',
    label: 'Northshore Care Coordinator',
    siteId: 'hospital-north',
    group: 'care-coordination',
    role: 'coordinator',
    allowedLeadingKeys: ['TENANT#hospital-north'],
    canWrite: true,
    canApprove: false,
    summary: 'Read & create inside TENANT#hospital-north only; cannot approve or touch other sites.',
  },
  {
    id: 'west-coord',
    label: 'Westside Clinic Coordinator',
    siteId: 'clinic-west',
    group: 'outpatient-intake',
    role: 'coordinator',
    allowedLeadingKeys: ['TENANT#clinic-west'],
    canWrite: true,
    canApprove: false,
    summary: 'Isolated strictly to PK = TENANT#clinic-west; zero access to Northshore or Sovereign Enclave.',
  },
  {
    id: 'gov-auditor',
    label: 'Sovereign Mission Auditor (Read-Only)',
    siteId: 'govcloud-enclave',
    group: 'mission-assurance',
    role: 'auditor',
    allowedLeadingKeys: ['TENANT#govcloud-enclave'],
    canWrite: false,
    canApprove: false,
    summary: 'Read-only access to PK = TENANT#govcloud-enclave; all mutations denied by infrastructure action policy.',
  },
  {
    id: 'pr-unauth',
    label: 'Unauthenticated PR Preview Viewer',
    siteId: 'pr-142-qa',
    group: 'anonymous-edge',
    role: 'unauthenticated-viewer',
    allowedLeadingKeys: [],
    canWrite: false,
    canApprove: false,
    summary: 'Blocked at CDN Edge Function (HTTP 403) before reaching origin storage or KV store.',
  },
]);

/** Returns the default super-admin or fallback site principal safely. */
export const getPrincipalByIndex = (index: number): AbacPrincipalProfile => {
  const principal = ABAC_PRINCIPALS[index] ?? ABAC_PRINCIPALS[0];
  if (!principal) throw new Error('ABAC_PRINCIPALS must contain at least one principal');
  return principal;
};

/** Formats the exact infrastructure policy Condition snippet active for a given principal. */
export const formatIamLeadingKeysPolicy = (principal: AbacPrincipalProfile): string => {
  if (principal.role === 'unauthenticated-viewer') {
    return 'Edge Policy: Edge Function blocks request (HTTP 403 no-store) — zero session credentials issued.';
  }

  const actions = principal.canApprove
    ? '["kv:GetItem", "kv:Query", "kv:PutItem", "kv:UpdateItem"]'
    : principal.canWrite
      ? '["kv:GetItem", "kv:Query", "kv:PutItem"]'
      : '["kv:GetItem", "kv:Query"]';
  const keys = JSON.stringify(principal.allowedLeadingKeys);

  return `Action: ${actions} | Condition: { "ForAllValues:StringLike": { "storage:PartitionPrefix": ${keys} } }`;
};
