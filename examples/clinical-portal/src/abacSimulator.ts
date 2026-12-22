import { describeAbacBusinessImpact, describeAbacScenario } from './abacPlainCopy.ts';
import type { SyntheticIntakeCase } from './portalData.ts';

/** Simulated IAM/RBAC principal with explicit tenant partition, group, and action permissions. */
export interface AbacPrincipalProfile {
  id: string;
  label: string;
  siteId: string;
  group: string;
  role: 'super-admin' | 'site-admin' | 'coordinator' | 'auditor' | 'unauthenticated-viewer';
  allowedLeadingKeys: ReadonlyArray<string>;
  canWrite: boolean;
  canApprove: boolean;
  summary: string;
}

/** Deterministic verdict emitted by the AWS IAM LeadingKeys + RBAC policy evaluator. */
export interface AbacPolicyDecision {
  allowed: boolean;
  httpStatus: 200 | 403;
  code: 'ALLOW' | 'IAM_LEADING_KEYS_DENY' | 'RBAC_ROLE_DENY' | 'EDGE_PREVIEW_403';
  enforcementLayer: string;
  callerLabel: string;
  targetPk: string;
  targetCaseId: string;
  action: 'GetItem' | 'PutItem' | 'UpdateStatus';
  evaluatedCondition: string;
  plainExplanation: string;
  scenarioPlain: string;
  businessImpact: string;
}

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

/** Formats the exact infrastructure policy Condition snippet active for a given principal. */
export function formatIamLeadingKeysPolicy(principal: AbacPrincipalProfile): string {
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
}

/** Evaluates a concrete partitioned-KV / edge operation against the active principal's row-prefix ABAC & role. */
export function evaluateAbacAccess(
  principal: AbacPrincipalProfile,
  targetCase: Pick<SyntheticIntakeCase, 'caseId' | 'institutionId'>,
  action: 'GetItem' | 'PutItem' | 'UpdateStatus',
): AbacPolicyDecision {
  const targetPk = `TENANT#${targetCase.institutionId}`;
  const scenarioPlain = describeAbacScenario(principal, targetCase, action);

  if (principal.role === 'unauthenticated-viewer') {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'EDGE_PREVIEW_403',
      enforcementLayer: 'CDN Edge Function Signed-Cookie Gate',
      callerLabel: principal.label,
      targetPk,
      targetCaseId: targetCase.caseId,
      action,
      evaluatedCondition: 'Cookie "preview_session" missing or invalid HMAC signature',
      plainExplanation: 'Blocked at CDN edge before the browser receives assets or API credentials.',
      scenarioPlain,
      businessImpact: describeAbacBusinessImpact('EDGE_PREVIEW_403', principal, targetCase, action),
    };
  }

  const partitionAllowed =
    principal.allowedLeadingKeys.includes('TENANT#*') ||
    principal.allowedLeadingKeys.includes(targetPk);

  if (!partitionAllowed) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'IAM_LEADING_KEYS_DENY',
      enforcementLayer: 'Infrastructure Policy (Row-Prefix ABAC)',
      callerLabel: principal.label,
      targetPk,
      targetCaseId: targetCase.caseId,
      action,
      evaluatedCondition: `Requested PK "${targetPk}" ∉ Allowed ${JSON.stringify(principal.allowedLeadingKeys)}`,
      plainExplanation: 'Even if app code forgot a WHERE tenant_id filter, infrastructure row-prefix ABAC physically blocks this cross-tenant query.',
      scenarioPlain,
      businessImpact: describeAbacBusinessImpact('IAM_LEADING_KEYS_DENY', principal, targetCase, action),
    };
  }

  if (action === 'PutItem' && !principal.canWrite) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'RBAC_ROLE_DENY',
      enforcementLayer: 'Infrastructure Least-Privilege Action Boundary',
      callerLabel: principal.label,
      targetPk,
      targetCaseId: targetCase.caseId,
      action,
      evaluatedCondition: `Role "${principal.role}" lacks kv:PutItem permission`,
      plainExplanation: 'Read-only auditors can inspect records in their enclave but cannot write or mutate state.',
      scenarioPlain,
      businessImpact: describeAbacBusinessImpact('RBAC_ROLE_DENY', principal, targetCase, action),
    };
  }

  if (action === 'UpdateStatus' && !principal.canApprove) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'RBAC_ROLE_DENY',
      enforcementLayer: 'Infrastructure Least-Privilege Action Boundary',
      callerLabel: principal.label,
      targetPk,
      targetCaseId: targetCase.caseId,
      action,
      evaluatedCondition: `Role "${principal.role}" (${principal.group}) lacks kv:UpdateItem approval grant`,
      plainExplanation: 'Coordinators can create intake items in their site, but only Site Admins can promote/approve records.',
      scenarioPlain,
      businessImpact: describeAbacBusinessImpact('RBAC_ROLE_DENY', principal, targetCase, action),
    };
  }

  return {
    allowed: true,
    httpStatus: 200,
    code: 'ALLOW',
    enforcementLayer: 'Infrastructure Policy (Row-Prefix ABAC + Role Action Match)',
    callerLabel: principal.label,
    targetPk,
    targetCaseId: targetCase.caseId,
    action,
    evaluatedCondition: `Requested PK "${targetPk}" ∈ Allowed ${JSON.stringify(principal.allowedLeadingKeys)}`,
    plainExplanation: 'Partition key and role action both satisfy the caller IAM session policy.',
    scenarioPlain,
    businessImpact: describeAbacBusinessImpact('ALLOW', principal, targetCase, action),
  };
}

/** Runs an automated cross-site and cross-role boundary verification matrix across all principals. */
export function runFullBoundaryVerificationSuite(
  cases: ReadonlyArray<SyntheticIntakeCase>,
): { totalProbes: number; passedAssertions: number; decisions: ReadonlyArray<AbacPolicyDecision> } {
  const bySite = (siteId: string): SyntheticIntakeCase =>
    cases.find((c) => c.institutionId === siteId) ?? cases[0]!;
  const principalById = (id: string): AbacPrincipalProfile =>
    ABAC_PRINCIPALS.find((p) => p.id === id) ?? ABAC_PRINCIPALS[0]!;

  const probes: Array<{ p: AbacPrincipalProfile; c: SyntheticIntakeCase; a: AbacPolicyDecision['action']; expectAllowed: boolean }> = [
    { p: principalById('north-coord'), c: bySite('hospital-north'), a: 'GetItem', expectAllowed: true },
    { p: principalById('north-coord'), c: bySite('clinic-west'), a: 'GetItem', expectAllowed: false },
    { p: principalById('north-coord'), c: bySite('hospital-north'), a: 'UpdateStatus', expectAllowed: false },
    { p: principalById('north-admin'), c: bySite('hospital-north'), a: 'UpdateStatus', expectAllowed: true },
    { p: principalById('west-coord'), c: bySite('govcloud-enclave'), a: 'GetItem', expectAllowed: false },
    { p: principalById('gov-auditor'), c: bySite('govcloud-enclave'), a: 'PutItem', expectAllowed: false },
    { p: principalById('pr-unauth'), c: bySite('pr-142-qa'), a: 'GetItem', expectAllowed: false },
  ];

  const decisions = probes.map((probe) => evaluateAbacAccess(probe.p, probe.c, probe.a));
  const passedAssertions = decisions.filter((d, idx) => d.allowed === probes[idx]!.expectAllowed).length;

  return { totalProbes: probes.length, passedAssertions, decisions };
}
