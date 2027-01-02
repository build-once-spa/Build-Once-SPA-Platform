import type { QualifyThresholds, QualifyViewport, QualifyViewportName } from './types.ts';

/** Canonical viewport preset identifiers for release qualification crawls. */
export const QUALIFY_VIEWPORT_NAME = /*#__PURE__*/ Object.freeze({
  DESKTOP_DARK: 'desktop-dark',
  DESKTOP_LIGHT: 'desktop-light',
  MOBILE: 'mobile',
  TV_10FT: 'tv-10ft',
} as const);

/** Canonical five-state UI coverage categories checked via declarative selectors. */
export const QUALIFY_STATE_KIND = /*#__PURE__*/ Object.freeze({
  IDEAL: 'ideal',
  LOADING: 'loading',
  EMPTY: 'empty',
  OVERFLOW: 'overflow',
  ERROR: 'error',
} as const);

/** Default production UI/UX quality floor thresholds. */
export const DEFAULT_QUALIFY_THRESHOLDS: QualifyThresholds = {
  maxInputFeedbackMs: 100,
  maxRouteTransitionMs: 1000,
  maxCls: 0.05,
  maxFooterJumpPx: 100,
  minDesktopTargetPx: 24,
  minMobileTargetPx: 44,
  minBodyFontPx: 16,
  minProseCh: 50,
  maxProseCh: 75,
  maxHorizontalOverflowPx: 0,
  requireZeroConsoleErrors: true,
  requireZeroHttpErrors: true,
  requireEmptyOverlayZero: true,
};

/** Built-in viewport presets for qualification crawls. */
export const QUALIFY_VIEWPORTS: Record<QualifyViewportName, QualifyViewport> = {
  'desktop-dark': {
    name: 'desktop-dark',
    width: 1280,
    height: 800,
    colorScheme: 'dark',
    isMobile: false,
    minTargetPx: 24,
  },
  'desktop-light': {
    name: 'desktop-light',
    width: 1280,
    height: 800,
    colorScheme: 'light',
    isMobile: false,
    minTargetPx: 24,
  },
  mobile: {
    name: 'mobile',
    width: 390,
    height: 844,
    colorScheme: 'dark',
    isMobile: true,
    minTargetPx: 44,
  },
  'tv-10ft': {
    name: 'tv-10ft',
    width: 1920,
    height: 1080,
    colorScheme: 'dark',
    isMobile: false,
    minTargetPx: 44,
  },
};
