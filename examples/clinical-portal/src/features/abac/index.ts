export { escapeAbacHtml, renderAbacAuditTrace, renderAbacPmScorecard } from './abacAuditRender.ts';
export { CLINICAL_PM_SCORECARD_COPY, describeAbacBusinessImpact, describeAbacScenario } from './abacPlainCopy.ts';
export { ABAC_PRINCIPALS, formatIamLeadingKeysPolicy, getPrincipalByIndex } from './abacPrincipals.ts';
export { renderAbacSimulatorSection } from './abacRender.ts';
export { evaluateAbacAccess, runFullBoundaryVerificationSuite } from './abacSimulator.ts';
export type {
  AbacPolicyDecision,
  AbacPrincipalProfile,
  AbacSectionViewModel,
} from './types.ts';
