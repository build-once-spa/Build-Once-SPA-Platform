import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';
import { describeAbacBusinessImpact, describeAbacScenario } from './abacPlainCopy.ts';
import { ABAC_PRINCIPALS, getPrincipalByIndex } from './abacPrincipals.ts';
import type { AbacPolicyDecision, AbacPrincipalProfile } from './types.ts';

/** Evaluates a concrete partitioned-KV / edge operation against the active principal's row-prefix ABAC & role. */
export const evaluateAbacAccess = (
  principal: AbacPrincipalProfile,
  targetCase: Pick<SyntheticIntakeCase, 'caseId' | 'institutionId'>,
  action: 'GetItem' | 'PutItem' | 'UpdateStatus',
): AbacPolicyDecision => {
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
};

/** Runs an automated cross-site and cross-role boundary verification matrix across all principals. */
export const runFullBoundaryVerificationSuite = (
  cases: ReadonlyArray<SyntheticIntakeCase>,
): { totalProbes: number; passedAssertions: number; decisions: ReadonlyArray<AbacPolicyDecision> } => {
  const firstCase = cases[0];
  if (!firstCase) return { totalProbes: 0, passedAssertions: 0, decisions: [] };

  const bySite = (siteId: string): SyntheticIntakeCase =>
    cases.find((c) => c.institutionId === siteId) ?? firstCase;
  const principalById = (id: string): AbacPrincipalProfile =>
    ABAC_PRINCIPALS.find((p) => p.id === id) ?? getPrincipalByIndex(0);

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
  const passedAssertions = decisions.filter((d, idx) => d.allowed === probes[idx]?.expectAllowed).length;

  return { totalProbes: probes.length, passedAssertions, decisions };
};
