export type {
  UiVerificationSchemaVersion, UiVerificationTier, UiGateErrorCode, CdpMouseEventStep, CdpEmulatedMediaParams,
  Tier1HappyPathCheck, Tier2BoundarySpec, Tier3TransitionStep, Tier4PointerDragCheck, Tier4ContrastSample,
  FourTierUiGateSpec, TierExecutionOutcome, FourTierUiGateRunner, ContrastCheckResult, UiGateFinding,
  FourTierUiGateReport,
} from './types.ts';
export {
  UI_GATE_ERROR_REGISTRY,
  UiGateError,
  type UiGateErrorDescriptor,
} from './uiGateErrors.ts';
export {
  assertLightDarkShadowContrast,
  buildCdpPointerDragSequence,
  buildMediaEmulationParams,
  computeWcagContrastRatio,
} from './uiVerificationCdp.ts';
export {
  formatFourTierUiGateMarkdown,
  runFourTierUiVerificationGate,
} from './uiVerificationGate.ts';
