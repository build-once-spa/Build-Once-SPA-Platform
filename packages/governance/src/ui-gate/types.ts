/** Schema version enforced on four-tier UI verification specs and reports. */
export type UiVerificationSchemaVersion = '1.0';

/** Gate tier identifier (`1`..`4`). */
export type UiVerificationTier = 1 | 2 | 3 | 4;

/** Structured error codes emitted by the 4-tier UI verification gate and CDP helpers. */
export type UiGateErrorCode =
  | 'INVALID_SPEC'
  | 'TIER1_HAPPY_PATH_FAILED'
  | 'TIER2_BOUNDARY_FAILED'
  | 'TIER3_MATRIX_FAILED'
  | 'TIER4_CDP_DRAG_FAILED'
  | 'TIER4_CONTRAST_FAILED'
  | 'INVALID_COLOR_INPUT'
  | 'RUNNER_ERROR';

/** Single CDP `Input.dispatchMouseEvent` payload emitted for pointer drag sequences. */
export interface CdpMouseEventStep {
  readonly method: 'Input.dispatchMouseEvent';
  readonly params: {
    readonly type: 'mousePressed' | 'mouseMoved' | 'mouseReleased';
    readonly x: number;
    readonly y: number;
    readonly button: 'left' | 'none';
    readonly buttons: number;
    readonly clickCount: number;
  };
}

/** CDP `Emulation.setEmulatedMedia` parameters derived from Tier 2 boundary settings. */
export interface CdpEmulatedMediaParams {
  readonly features: ReadonlyArray<{ readonly name: string; readonly value: string }>;
}

/** Tier 1 happy-path route, selector, and expected visible text assertion. */
export interface Tier1HappyPathCheck {
  readonly id: string;
  readonly route: string;
  readonly expectSelector: string;
  readonly expectText: string;
}

/** Tier 2 boundary invariants (`320px`, `0`, `min/max`, `reduced-motion`, `forced-colors`). */
export interface Tier2BoundarySpec {
  readonly minWidthPx: number;
  readonly zeroValue: number;
  readonly minMax: readonly [number, number];
  readonly prefersReducedMotion: 'reduce' | 'no-preference';
  readonly forcedColors: 'active' | 'none';
  readonly prefersColorScheme?: 'light' | 'dark' | undefined;
}

/** Tier 3 cross-feature transition step (e.g., `tv-720p -> slider drag -> light-mode -> shadow-dom border`). */
export interface Tier3TransitionStep {
  readonly id: string;
  readonly fromState: string;
  readonly action: string;
  readonly toState: string;
  readonly expectSelector?: string | undefined;
}

/** Tier 4 real CDP pointer-drag coordinate check and optional expected numeric bounds. */
export interface Tier4PointerDragCheck {
  readonly id: string;
  readonly selector: string;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly steps: number;
  readonly expectedMinValue?: number | undefined;
  readonly expectedMaxValue?: number | undefined;
}

/** Computed Light/Dark Shadow DOM color sample for WCAG contrast verification. */
export interface Tier4ContrastSample {
  readonly id: string;
  readonly mode: 'light' | 'dark';
  readonly selector: string;
  readonly foreground: string;
  readonly background: string;
  readonly isLargeOrUi?: boolean | undefined;
}

/** Top-level input specification consumed by `runFourTierUiVerificationGate`. */
export interface FourTierUiGateSpec {
  readonly schemaVersion: UiVerificationSchemaVersion;
  readonly targetUrl: string;
  readonly tier1: readonly Tier1HappyPathCheck[];
  readonly tier2: Tier2BoundarySpec;
  readonly tier3Matrix: readonly Tier3TransitionStep[];
  readonly tier4Drags: readonly Tier4PointerDragCheck[];
  readonly tier4Contrast: readonly Tier4ContrastSample[];
}

/** Observation returned by the injected browser/CDP runner for one check. */
export interface TierExecutionOutcome {
  readonly ok: boolean;
  readonly detail?: string | undefined;
  readonly observedValue?: number | undefined;
}

/** Dependency-injected runner executing each tier against a live CDP/browser session. */
export interface FourTierUiGateRunner {
  runTier1(check: Tier1HappyPathCheck, targetUrl: string): Promise<TierExecutionOutcome>;
  runTier2Boundary(boundary: Tier2BoundarySpec, media: CdpEmulatedMediaParams, targetUrl: string): Promise<TierExecutionOutcome>;
  runTier3Transition(step: Tier3TransitionStep, targetUrl: string): Promise<TierExecutionOutcome>;
  runTier4Drag(drag: Tier4PointerDragCheck, events: readonly CdpMouseEventStep[], targetUrl: string): Promise<TierExecutionOutcome>;
  sampleTier4Contrast?: ((sample: Tier4ContrastSample, targetUrl: string) => Promise<{ readonly foreground: string; readonly background: string }>) | undefined;
}

/** Evaluated WCAG contrast result returned by `assertLightDarkShadowContrast`. */
export interface ContrastCheckResult {
  readonly id: string;
  readonly mode: 'light' | 'dark';
  readonly selector: string;
  readonly ratio: number;
  readonly threshold: number;
}

/** Individual pass/fail finding recorded during 4-tier gate evaluation. */
export interface UiGateFinding {
  readonly tier: UiVerificationTier;
  readonly id: string;
  readonly ok: boolean;
  readonly code?: UiGateErrorCode | undefined;
  readonly detail: string;
}

/** Complete structured report emitted by `runFourTierUiVerificationGate`. */
export interface FourTierUiGateReport {
  readonly schemaVersion: UiVerificationSchemaVersion;
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly targetUrl: string;
  readonly findings: readonly UiGateFinding[];
  readonly errorCodes: readonly UiGateErrorCode[];
  readonly summary: { readonly total: number; readonly passed: number; readonly failed: number };
}
