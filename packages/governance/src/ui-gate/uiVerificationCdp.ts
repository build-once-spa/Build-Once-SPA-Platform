import type {
  CdpEmulatedMediaParams,
  CdpMouseEventStep,
  ContrastCheckResult,
  Tier2BoundarySpec,
  Tier4ContrastSample,
  UiGateErrorCode,
} from './types.ts';
import { UiGateError } from './uiGateErrors.ts';

const fail = (code: UiGateErrorCode, msg: string): never => {
  throw new UiGateError(code, msg);
};

const step = (
  type: CdpMouseEventStep['params']['type'],
  x: number,
  y: number,
  button: 'left' | 'none',
  buttons: number,
  clickCount: number,
): CdpMouseEventStep => {
  const round = (v: number): number => Math.round(v * 100) / 100;
  return {
    method: 'Input.dispatchMouseEvent', params: {
      type,
      x: round(x),
      y: round(y),
      button,
      buttons,
      clickCount,
    }
  };
};

const parseHexRgb = (raw: string, hex: string): readonly [number, number, number] => {
  if (!/^[0-9a-f]+$/.test(hex) || (hex.length !== 3 && hex.length !== 6 && hex.length !== 8)) {
    fail('INVALID_COLOR_INPUT', raw);
  }

  if (hex.length === 3) {
    return [parseInt(hex.charAt(0), 16) * 17, parseInt(hex.charAt(1), 16) * 17, parseInt(hex.charAt(2), 16) * 17];
  }

  if (hex.length === 8 && parseInt(hex.slice(6), 16) === 0) fail('INVALID_COLOR_INPUT', raw);

  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
};

const parseRgb = (raw: string): readonly [number, number, number] => {
  const s = raw.trim().toLowerCase();
  if (s.startsWith('#')) return parseHexRgb(raw, s.slice(1));

  if (!/^rgba?\(/.test(s) || !s.endsWith(')')) fail('INVALID_COLOR_INPUT', raw);

  const p = s.slice(s.indexOf('(') + 1, -1).replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
  const n = p.map(Number);

  if (p.length < 3 || p.length > 4 || n.some((v, i) => !Number.isFinite(v) || (i < 3 ? v < 0 || v > 255 : v <= 0 || v > 1))) {
    fail('INVALID_COLOR_INPUT', raw);
  }

  return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0];
};

const luminance = (rgb: readonly [number, number, number]): number => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

/** Builds deterministic CDP `Input.dispatchMouseEvent` steps (`mousePressed`, `mouseMoved`, `mouseReleased`). */
export const buildCdpPointerDragSequence = (
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  steps: number,
): readonly CdpMouseEventStep[] => {
  if (![
    startX,
    startY,
    endX,
    endY,
    steps,
  ].every(Number.isFinite) || steps < 1) fail('INVALID_SPEC', 'steps>=1');

  const n = Math.floor(steps);
  const out: CdpMouseEventStep[] = [step('mousePressed', startX, startY, 'left', 1, 1)];

  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    out.push(step('mouseMoved', startX + (endX - startX) * t, startY + (endY - startY) * t, 'none', 1, 0));
  }

  out.push(step('mouseReleased', endX, endY, 'left', 0, 1));
  return Object.freeze(out);
};

/** Generates CDP `Emulation.setEmulatedMedia` parameters for Tier 2 accessibility and theme boundaries. */
export const buildMediaEmulationParams = (b: Tier2BoundarySpec): CdpEmulatedMediaParams => {
  if (
    (b.prefersReducedMotion !== 'reduce' && b.prefersReducedMotion !== 'no-preference') ||
    (b.forcedColors !== 'active' && b.forcedColors !== 'none')
  ) {
    fail('TIER2_BOUNDARY_FAILED', 'media');
  }

  const features: Array<{ readonly name: string; readonly value: string }> = [
    { name: 'prefers-reduced-motion', value: b.prefersReducedMotion },
    { name: 'forced-colors', value: b.forcedColors },
  ];

  if (b.prefersColorScheme === 'light' || b.prefersColorScheme === 'dark') {
    features.push({ name: 'prefers-color-scheme', value: b.prefersColorScheme });
  }

  return Object.freeze({ features: Object.freeze(features) });
};

/** Computes WCAG 2.1 contrast ratio (`1..21`) from hex or `rgb()`/`rgba()` strings; throws `INVALID_COLOR_INPUT` on bad input. */
export const computeWcagContrastRatio = (fgHexOrRgb: string, bgHexOrRgb: string): number => {
  const f = luminance(parseRgb(fgHexOrRgb));
  const b = luminance(parseRgb(bgHexOrRgb));

  return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 1e4) / 1e4;
};

/** Verifies Light/Dark Shadow DOM contrast ratios (`>= 4.5` normal text, `>= 3.0` large/UI) and throws on violations. */
export const assertLightDarkShadowContrast = (
  samples: readonly Tier4ContrastSample[],
): readonly ContrastCheckResult[] => {
  if (!samples.length) fail('TIER4_CONTRAST_FAILED', 'empty');

  return Object.freeze(
    samples.map((s) => {
      const threshold = s.isLargeOrUi ? 3 : 4.5;
      const ratio = computeWcagContrastRatio(s.foreground, s.background);

      if (ratio < threshold) fail('TIER4_CONTRAST_FAILED', `${s.id} ${ratio}<${threshold}`);
      return {
        id: s.id,
        mode: s.mode,
        selector: s.selector,
        ratio,
        threshold,
      };
    }),
  );
};
