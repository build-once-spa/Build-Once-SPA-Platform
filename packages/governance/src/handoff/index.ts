export {
  HANDOFF_ARTIFACT_TEMPLATE,
  validateHandoffArtifacts,
} from './artifactGate.ts';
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
