import type { ActionRunStamp } from '#shared';
import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';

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

/** View state required to render the Sky-High Admin & Isolated Site/Role ABAC Simulator. */
export interface AbacSectionViewModel {
  viewMode: 'sky-high-admin' | 'isolated-role';
  activePrincipal: AbacPrincipalProfile;
  activeMountId?: string;
  cases: ReadonlyArray<SyntheticIntakeCase>;
  auditLog: ReadonlyArray<AbacPolicyDecision>;
  suiteSummary: string;
  suiteRunStamp?: ActionRunStamp | null;
}
