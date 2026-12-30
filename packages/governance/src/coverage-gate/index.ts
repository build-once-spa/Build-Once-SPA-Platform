export { runCoverageGate } from './coverageGate.ts';
export { runCoverageGateAsync } from './pooledCoverageGate.ts';
export type { CoverageGateOptions, CoverageGateReport } from './coverageGate.ts';
export { expandSimpleGlob, parseCoverageTotals } from './coverageHelpers.ts';
export type { ParsedCoverageTotals } from './coverageHelpers.ts';
export { auditCoverageScope } from './coverageScopeAudit.ts';
export type { CoverageScopeAuditOptions, CoverageScopeAuditResult } from './coverageScopeAudit.ts';
