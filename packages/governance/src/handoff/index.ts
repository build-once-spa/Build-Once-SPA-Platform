export {
  HANDOFF_ARTIFACT_TEMPLATE,
  validateHandoffArtifacts,
} from './artifactGate.ts';
export { checkHandoffFreshness } from './handoffFreshness.ts';
export type {
  HandoffFreshnessOptions,
  HandoffFreshnessReport,
  HandoffFreshnessStatus,
} from './handoffFreshness.ts';
export { renderHandoffArtifactTemplate } from './workLogTemplate.ts';
export type {
  HandoffArtifactCheckSummary,
  HandoffArtifactGateOptions,
  HandoffArtifactGateResult,
  HandoffArtifactRequirement,
} from './artifactGate.ts';
export type {
  GateSeverity,
  HandoffGateFinding,
} from './artifactText.ts';
