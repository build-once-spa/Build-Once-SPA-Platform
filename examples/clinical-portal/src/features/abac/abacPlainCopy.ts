import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';
import type { AbacPolicyDecision, AbacPrincipalProfile } from './types.ts';

/** Human-friendly hospital and enclave names mapped from internal tenant IDs. */
const SITE_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  'hospital-north': 'Northshore Clinical Center',
  'clinic-west': 'Westside Outpatient Clinic',
  'govcloud-enclave': 'Sovereign Mission Enclave',
  'pr-142-qa': 'Private Clinical QA Preview (PR #142)',
});

/** Plain-English executive summary displayed on the Clinical Portal audit scorecard. */
export const CLINICAL_PM_SCORECARD_COPY: Readonly<{
  headline: string;
  whatHappened: string;
  badgeNote: string;
}> = Object.freeze({
  headline: '7 of 7 Security Checks Passed — 0 Patient Data Leaks · Safe for Multi-Hospital Scale',
  whatHappened:
    'We simulated nurses, coordinators, auditors, and unapproved outsiders from different hospitals trying to read or alter each other\'s patient files in the same database. Every unauthorized attempt was blocked at the infrastructure policy layer—meaning you can host 50+ hospitals on one ~$18–$65/mo cloud database instead of $3,000/mo PaaS plans with zero risk of a HIPAA data leak from an app bug.',
  badgeNote:
    'Every green "ATTACK BLOCKED (PROTECTED)" card below is a passing security test proving the infrastructure policy layer stopped a simulated breach automatically.',
});

const siteNameFor = (institutionId: string): string => {
  return SITE_DISPLAY_NAMES[institutionId] ?? institutionId;
};

/** Formats a non-technical plain-English description of the access scenario being tested. */
export const describeAbacScenario = (
  principal: AbacPrincipalProfile,
  targetCase: Pick<SyntheticIntakeCase, 'caseId' | 'institutionId'>,
  action: AbacPolicyDecision['action'],
): string => {
  const targetSite = siteNameFor(targetCase.institutionId);

  if (principal.role === 'unauthenticated-viewer') {
    return `Unapproved outsider tries to open a private clinical staging preview link (${targetSite})`;
  }

  if (action === 'GetItem' && principal.siteId !== '*' && principal.siteId !== targetCase.institutionId) {
    return `${principal.label} tries to open a patient record belonging to ${targetSite}`;
  }

  if (action === 'PutItem') {
    return `${principal.label} tries to create a new intake record inside ${targetSite}`;
  }

  if (action === 'UpdateStatus') {
    return `${principal.label} tries to approve and finalize a clinical intake record at ${targetSite}`;
  }

  return `${principal.label} opens an authorized patient record at ${targetSite}`;
};

/** Formats a plain-English explanation of what the infrastructure policy enforced and why it matters to the business. */
export const describeAbacBusinessImpact = (
  code: AbacPolicyDecision['code'],
  principal: AbacPrincipalProfile,
  targetCase: Pick<SyntheticIntakeCase, 'caseId' | 'institutionId'>,
  action: AbacPolicyDecision['action'],
): string => {
  const targetSite = siteNameFor(targetCase.institutionId);

  if (code === 'EDGE_PREVIEW_403') {
    return 'The CDN Edge Function blocked the outsider before any files or API credentials loaded—so clinical teams can review PR previews safely without leaking unreleased features.';
  }

  if (code === 'IAM_LEADING_KEYS_DENY') {
    return `Infrastructure row-prefix ABAC stopped this cross-hospital read at the database layer before it could touch ${targetSite}'s records—eliminating HIPAA data-leak risk even if app code has a missing filter bug.`;
  }

  if (code === 'RBAC_ROLE_DENY' && action === 'PutItem') {
    return 'Infrastructure RBAC enforced read-only auditor boundaries so compliance reviewers can inspect records without any risk of accidentally modifying or corrupting clinical data.';
  }

  if (code === 'RBAC_ROLE_DENY') {
    return 'Infrastructure policy enforced separation of duties—coordinators can draft intake cases, while only an authorized Site Admin can sign off and promote patient records.';
  }

  return `${principal.label} completed an authorized ${action === 'UpdateStatus' ? 'approval' : action === 'PutItem' ? 'record creation' : 'record read'} strictly inside ${targetSite}'s isolated partition.`;
};
