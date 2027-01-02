import type { QUALIFY_STATE_KIND, QUALIFY_VIEWPORT_NAME } from './qualifyDefaults.ts';

/** Supported viewport presets for release qualification crawls. */
export type QualifyViewportName = (typeof QUALIFY_VIEWPORT_NAME)[keyof typeof QUALIFY_VIEWPORT_NAME];

/** Viewport dimensions, color scheme, and ergonomic target floor. */
export interface QualifyViewport {
  readonly name: QualifyViewportName; readonly width: number; readonly height: number;
  readonly colorScheme: 'dark' | 'light'; readonly isMobile: boolean; readonly minTargetPx: number;
}

/** Configurable UI/UX and runtime quality floor thresholds. */
export interface QualifyThresholds {
  readonly maxInputFeedbackMs: number; readonly maxRouteTransitionMs: number;
  readonly maxCls: number; readonly maxFooterJumpPx: number;
  readonly minDesktopTargetPx: number; readonly minMobileTargetPx: number;
  readonly minBodyFontPx: number; readonly minProseCh: number; readonly maxProseCh: number;
  readonly maxHorizontalOverflowPx: number; readonly requireZeroConsoleErrors: boolean;
  readonly requireZeroHttpErrors: boolean; readonly requireEmptyOverlayZero: boolean;
}

/** Five-state UI coverage categories checked via declarative selectors. */
export type QualifyStateKind = (typeof QUALIFY_STATE_KIND)[keyof typeof QUALIFY_STATE_KIND];

/** Declarative state marker probe evaluated on a route. */
export interface QualifyRouteStateProbe { readonly state: QualifyStateKind; readonly selector: string }

/** Input options for `runQualify`. */
export interface QualifyOptions {
  readonly url: string; readonly routes?: readonly string[]; readonly viewports?: readonly QualifyViewportName[];
  readonly distDir?: string; readonly expectedSha?: string; readonly allowMockPatterns?: readonly string[];
  readonly stateProbes?: readonly QualifyRouteStateProbe[]; readonly thresholds?: Partial<QualifyThresholds>;
  readonly timeoutMs?: number; readonly settleMs?: number;
}

/** Individual UI/UX, containment, hydration, or runtime violation. */
export interface UxFloorViolation {
  readonly category: 'usability' | 'ergonomics' | 'containment' | 'hydration' | 'performance' | 'runtime' | 'state';
  readonly code: string; readonly selector?: string; readonly detail: string;
}

/** Measured metrics for one route + viewport qualification pass. */
export interface UxFloorMetrics {
  readonly hasMainLandmark: boolean; readonly hasSkipLink: boolean; readonly hasActiveNavOrLiveRegion: boolean;
  readonly unlabeledInteractiveCount: number; readonly focusTrapCount: number; readonly undersizedTargetCount: number;
  readonly bodyFontPx: number; readonly proseOutOfBoundsCount: number; readonly horizontalOverflowPx: number;
  readonly cls: number; readonly footerJumpPx: number; readonly emptyOverlayViolations: number;
  readonly inputFeedbackMs: number | null; readonly routeTransitionMs: number;
  readonly consoleErrorCount: number; readonly pageErrorCount: number; readonly httpErrorCount: number;
  readonly missingStates: readonly QualifyStateKind[];
}

/** Qualification result for a single route and viewport combination. */
export interface RouteQualifyResult {
  readonly route: string; readonly viewport: QualifyViewportName; readonly ok: boolean;
  readonly metrics: UxFloorMetrics; readonly violations: readonly UxFloorViolation[];
}

/** Single artifact purity violation found in a built `dist` directory. */
export interface ArtifactPurityFinding {
  readonly file: string; readonly kind: 'forbidden-file' | 'forbidden-package-marker'; readonly detail: string;
}

/** Filesystem purity scan summary for a built SPA `dist` directory. */
export interface ArtifactPurityResult {
  readonly ok: boolean; readonly distDir: string; readonly scannedFiles: number;
  readonly findings: readonly ArtifactPurityFinding[];
}

/** Complete release-qualification report emitted by `runQualify`. */
export interface QualifyReport {
  readonly ok: boolean; readonly url: string; readonly timestamp: string;
  readonly shaCheck?: { readonly ok: boolean; readonly expected: string; readonly actual?: string; readonly detail: string };
  readonly artifactPurity?: ArtifactPurityResult; readonly routes: readonly RouteQualifyResult[];
  readonly totalViolations: number; readonly thresholds: QualifyThresholds;
}
