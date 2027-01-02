import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';
import { describeAbacBusinessImpact, describeAbacScenario } from './abacPlainCopy.ts';
import type { AbacPolicyDecision, AbacPrincipalProfile } from './types.ts';

export { runFullBoundaryVerificationSuite } from './abacBoundarySuite.ts';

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
