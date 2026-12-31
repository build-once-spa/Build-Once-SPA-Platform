/** Snapshot of a dynamic shell overlay/tour/banner/modal element during hydration. */
export interface HydrationOverlaySnapshot {
  readonly selector: string;
  readonly visible: boolean;
  readonly hasContent: boolean;
  readonly width?: number;
  readonly height?: number;
}

/** Input payload evaluated by `evaluateHydrationStabilityProbe`. */
export interface HydrationStabilityProbeInput {
  readonly cls: number;
  readonly footerTopSamples: readonly number[];
  readonly overlays: readonly HydrationOverlaySnapshot[];
}

/** Threshold options for `evaluateHydrationStabilityProbe`. */
export interface HydrationStabilityProbeOptions {
  readonly maxCls?: number;
  readonly maxFooterJumpPx?: number;
}

/** Individual hydration or route-commit stability violation. */
export interface HydrationStabilityViolation {
  readonly kind: 'cls-exceeded' | 'empty-overlay' | 'footer-teleport';
  readonly detail: string;
  readonly selector?: string;
}

/** Structured hydration stability report emitted by `evaluateHydrationStabilityProbe`. */
export interface HydrationStabilityReport {
  readonly ok: boolean;
  readonly cls: number;
  readonly emptyOverlayViolations: number;
  readonly footerJumpPx: number;
  readonly violations: readonly HydrationStabilityViolation[];
}

/** Options accepted by `probeHydrationStability`. */
export interface ProbeHydrationStabilityOptions extends HydrationStabilityProbeOptions {
  readonly snapshot?: HydrationStabilityProbeInput;
  readonly evaluate?: () => Promise<HydrationStabilityProbeInput>;
}

const DEFAULT_MAX_CLS = 0.05;
const DEFAULT_MAX_FOOTER_JUMP_PX = 100;
const DEFAULT_OVERLAY_SELECTORS = '[role="dialog"], [role="alertdialog"], [data-tour-overlay], sbc-tour-overlay';

const computeUpwardFooterJumpPx = (samples: readonly number[]): number => {
  let maxSeenTop = Number.NEGATIVE_INFINITY;
  let maxJump = 0;
  for (const top of samples) {
    if (top > maxSeenTop) maxSeenTop = top;
    const upwardJump = maxSeenTop - top;
    if (upwardJump > maxJump) maxJump = upwardJump;
  }
  return maxJump;
};

/** Evaluates CLS, empty visible overlays, and upward footer teleport against atomic hydration thresholds. */
export const evaluateHydrationStabilityProbe = (
  input: HydrationStabilityProbeInput,
  options: HydrationStabilityProbeOptions = {},
): HydrationStabilityReport => {
  const maxCls = options.maxCls ?? DEFAULT_MAX_CLS;
  const maxFooterJumpPx = options.maxFooterJumpPx ?? DEFAULT_MAX_FOOTER_JUMP_PX;
  const violations: HydrationStabilityViolation[] = [];

  if (input.cls > maxCls) {
    violations.push({
      kind: 'cls-exceeded',
      detail: `Cumulative Layout Shift (${input.cls.toFixed(4)}) exceeds maxCls (${maxCls}).`,
    });
  }

  let emptyOverlayViolations = 0;
  for (const overlay of input.overlays) {
    const hasArea = (overlay.width ?? 1) > 0 && (overlay.height ?? 1) > 0;
    if (overlay.visible && !overlay.hasContent && hasArea) {
      emptyOverlayViolations += 1;
      violations.push({
        kind: 'empty-overlay',
        selector: overlay.selector,
        detail: `Visible overlay "${overlay.selector}" rendered with empty content during hydration.`,
      });
    }
  }

  const footerJumpPx = computeUpwardFooterJumpPx(input.footerTopSamples);
  if (footerJumpPx > maxFooterJumpPx) {
    violations.push({
      kind: 'footer-teleport',
      detail: `Footer jumped upward by ${footerJumpPx}px, exceeding maxFooterJumpPx (${maxFooterJumpPx}px).`,
    });
  }

  return {
    ok: violations.length === 0,
    cls: input.cls,
    emptyOverlayViolations,
    footerJumpPx,
    violations,
  };
};

/** Builds a zero-dependency browser JS evaluation expression collecting `HydrationStabilityProbeInput`. */
export const buildHydrationStabilityEvalExpression = (
  overlaySelectors = DEFAULT_OVERLAY_SELECTORS,
  footerSelector = 'footer, [role="contentinfo"]',
): string => {
  const overlaySel = JSON.stringify(overlaySelectors);
  const footerSel = JSON.stringify(footerSelector);
  return `(() => {
    const shifts = performance.getEntriesByType ? performance.getEntriesByType('layout-shift') : [];
    const cls = shifts.reduce((acc, e) => (!e.hadRecentInput && typeof e.value === 'number' ? acc + e.value : acc), 0);
    const footerEl = document.querySelector(${footerSel});
    const footerTopSamples = footerEl ? [footerEl.getBoundingClientRect().top] : [];
    const overlays = Array.from(document.querySelectorAll(${overlaySel})).map((el, idx) => {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const visible = !el.hidden && style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
      const text = (el.textContent || '').trim();
      const shadowText = el.shadowRoot ? (el.shadowRoot.textContent || '').trim() : '';
      return {
        selector: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '[' + idx + ']',
        visible,
        hasContent: Boolean(text || shadowText),
        width: rect.width,
        height: rect.height
      };
    });
    return { cls, footerTopSamples, overlays };
  })()`;
};

/** Runs the hydration stability probe using an injected browser `evaluate` callback or `snapshot`. */
export const probeHydrationStability = async (
  options: ProbeHydrationStabilityOptions,
): Promise<HydrationStabilityReport> => {
  const input = options.snapshot ?? (options.evaluate ? await options.evaluate() : undefined);
  if (!input) {
    throw new Error('probeHydrationStability requires either a snapshot or an evaluate() callback.');
  }
  return evaluateHydrationStabilityProbe(input, options);
};
