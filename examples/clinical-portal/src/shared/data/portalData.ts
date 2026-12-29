/** Synthetic institutional mount target demonstrating zero-rebuild runtime base-path adaptation. */
export interface InstitutionMountProfile {
  id: string;
  name: string;
  sector: 'Healthcare / HIPAA' | 'Defense / Sovereign';
  mountPrefix: string;
  residency: string;
  authMode: string;
  previewTokenRequired: boolean;
}

/** Synthetic non-PHI case workflow readout exposing partition isolation per institution. */
export interface SyntheticIntakeCase {
  caseId: string;
  institutionId: string;
  group: string;
  program: string;
  coordinator: string;
  status: 'pending' | 'ready' | 'completed';
  slaLabel: string;
}

/** Deterministic Private Cloud Edge vs. Enterprise PaaS + HIPAA BAA cost model output. */
export interface PortalCostEstimate {
  readonly paasAnnual: number;
  readonly awsAnnual: number;
  readonly awsMonthlyEquivalent: number;
  readonly netSavings: number;
}

/** Computes coherent annual, monthly-equivalent, and savings figures from the two calculator sliders. */
export const computePortalCostEstimate = (calcTenants: number, calcSeats: number): PortalCostEstimate => {
  const tenants = Math.max(1, Math.floor(Number.isFinite(calcTenants) ? calcTenants : 4));
  const seats = Math.max(3, Math.floor(Number.isFinite(calcSeats) ? calcSeats : 10));
  const paasAnnual = tenants * 4800 + seats * 2400 + 18000;
  const awsAnnual = Math.max(12, tenants * 6);
  return {
    paasAnnual,
    awsAnnual,
    awsMonthlyEquivalent: awsAnnual / 12,
    netSavings: Math.max(0, paasAnnual - awsAnnual),
  };
};

/** Formats the Private Cloud Edge estimate with an exact monthly equivalent (never a disconnected floor). */
export const formatPrivateEdgeCost = (estimate: PortalCostEstimate): string => {
  return `~$${estimate.awsAnnual.toLocaleString()}/yr (~$${estimate.awsMonthlyEquivalent.toFixed(2)}/mo equivalent)`;
};

/** Institutional & air-gapped enclave mount profiles sharing one immutable bundle. */
export const INSTITUTION_MOUNTS: ReadonlyArray<InstitutionMountProfile> = Object.freeze([
  {
    id: 'hospital-north',
    name: 'Northshore Clinical Center',
    sector: 'Healthcare / HIPAA',
    mountPrefix: '/hospital-north',
    residency: 'Private Origin Gate · BAA Cloud Account',
    authMode: 'OAuth 2.1 + Hardware KMS + Row-Prefix ABAC',
    previewTokenRequired: false,
  },
  {
    id: 'clinic-west',
    name: 'Westside Outpatient Clinic',
    sector: 'Healthcare / HIPAA',
    mountPrefix: '/clinic-west',
    residency: 'Private Origin Gate · Shared Build Artifact',
    authMode: 'OAuth 2.1 + Hardware KMS + Per-Clinic Tenant Isolation',
    previewTokenRequired: false,
  },
  {
    id: 'govcloud-enclave',
    name: 'Sovereign / Air-Gapped Enclave',
    sector: 'Defense / Sovereign',
    mountPrefix: '/enclave/mission-ops',
    residency: 'Sovereign Cloud / Offline Air-Gap · Zero Third-Party PaaS',
    authMode: 'PKI / Enterprise IdP + Immutable SHA Provenance',
    previewTokenRequired: false,
  },
  {
    id: 'pr-142-qa',
    name: 'Private Clinical QA Preview (PR #142)',
    sector: 'Healthcare / HIPAA',
    mountPrefix: '/previews/pr-142',
    residency: 'Ephemeral Origin Prefix (14-Day Lifecycle Expiry)',
    authMode: 'Edge Function ?preview_token -> HttpOnly Secure Cookie Gate',
    previewTokenRequired: true,
  },
]);

/** 100% synthetic non-PHI placeholder workflow cases (zero real patient information). */
export const SYNTHETIC_INTAKE_CASES: ReadonlyArray<SyntheticIntakeCase> = Object.freeze([
  {
    caseId: 'CASE-1042',
    institutionId: 'hospital-north',
    group: 'care-coordination',
    program: 'Medicaid Care Coordination (Synthetic)',
    coordinator: 'Team Alpha · Desk 4',
    status: 'ready',
    slaLabel: 'SLA: 2h remaining',
  },
  {
    caseId: 'CASE-1048',
    institutionId: 'hospital-north',
    group: 'clinical-admin',
    program: 'Post-Discharge Navigation (Synthetic)',
    coordinator: 'Team Alpha · Desk 2',
    status: 'pending',
    slaLabel: 'Awaiting admin sign-off',
  },
  {
    caseId: 'CASE-2019',
    institutionId: 'clinic-west',
    group: 'outpatient-intake',
    program: 'Outpatient Benefits Eligibility (Synthetic)',
    coordinator: 'Team Bravo · Desk 1',
    status: 'ready',
    slaLabel: 'SLA: 4h remaining',
  },
  {
    caseId: 'CASE-2024',
    institutionId: 'clinic-west',
    group: 'outpatient-intake',
    program: 'Preventive Screening Outreach (Synthetic)',
    coordinator: 'Team Bravo · Desk 3',
    status: 'completed',
    slaLabel: 'Verified & synced',
  },
  {
    caseId: 'ATO-9001',
    institutionId: 'govcloud-enclave',
    group: 'mission-assurance',
    program: 'Low-to-High SHA Provenance Verification',
    coordinator: 'Mission Assurance Gate',
    status: 'completed',
    slaLabel: 'SHA-256 matched',
  },
  {
    caseId: 'QA-0142',
    institutionId: 'pr-142-qa',
    group: 'ephemeral-qa',
    program: 'Ephemeral Clinical Release Sign-Off',
    coordinator: 'Clinical QA Reviewer',
    status: 'pending',
    slaLabel: 'Token-gated preview',
  },
]);
