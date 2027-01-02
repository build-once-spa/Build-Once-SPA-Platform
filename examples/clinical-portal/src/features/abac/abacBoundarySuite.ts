import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';
import { ABAC_PRINCIPALS, getPrincipalByIndex } from './abacPrincipals.ts';
import { evaluateAbacAccess } from './abacSimulator.ts';
import type { AbacPolicyDecision, AbacPrincipalProfile } from './types.ts';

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

  const probes: Array<{
    p: AbacPrincipalProfile;
    c: SyntheticIntakeCase;
    a: AbacPolicyDecision['action'];
    expectAllowed: boolean;
  }> = [
      {
        p: principalById('north-coord'),
        c: bySite('hospital-north'),
        a: 'GetItem',
        expectAllowed: true,
      },
      {
        p: principalById('north-coord'),
        c: bySite('clinic-west'),
        a: 'GetItem',
        expectAllowed: false,
      },
      {
        p: principalById('north-coord'),
        c: bySite('hospital-north'),
        a: 'UpdateStatus',
        expectAllowed: false,
      },
      {
        p: principalById('north-admin'),
        c: bySite('hospital-north'),
        a: 'UpdateStatus',
        expectAllowed: true,
      },
      {
        p: principalById('west-coord'),
        c: bySite('govcloud-enclave'),
        a: 'GetItem',
        expectAllowed: false,
      },
      {
        p: principalById('gov-auditor'),
        c: bySite('govcloud-enclave'),
        a: 'PutItem',
        expectAllowed: false,
      },
      {
        p: principalById('pr-unauth'),
        c: bySite('pr-142-qa'),
        a: 'GetItem',
        expectAllowed: false,
      },
    ];

  const decisions = probes.map((probe) => evaluateAbacAccess(probe.p, probe.c, probe.a));
  const passedAssertions = decisions.filter((d, idx) => d.allowed === probes[idx]?.expectAllowed).length;

  return { totalProbes: probes.length, passedAssertions, decisions };
};
