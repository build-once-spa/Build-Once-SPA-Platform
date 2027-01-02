/** Axis-aligned DOM bounding rectangle in CSS pixels. */
export interface BoxRect {
  readonly left: number; readonly top: number; readonly right: number;
  readonly bottom: number; readonly width: number; readonly height: number;
}

/** Measured geometry snapshot of one DOM element and its clipping container. */
export interface BoxElementSnapshot {
  readonly selector: string;
  readonly tagName?: string;
  readonly rect: BoxRect;
  readonly containerRect?: BoxRect;
  readonly scrollWidth?: number;
  readonly clientWidth?: number;
  readonly clipped?: boolean;
}

/** Viewport and root document width metrics captured during a containment probe. */
export interface BoxViewportMetrics {
  readonly width: number; readonly height: number; readonly documentScrollWidth: number;
}

/** Input payload evaluated by `evaluateBoxContainment`. */
export interface BoxContainmentProbeInput {
  readonly viewport: BoxViewportMetrics; readonly elements: readonly BoxElementSnapshot[];
}

/** Individual RFC-005 box-containment or horizontal-overflow violation. */
export interface BoxContainmentViolation {
  readonly selector: string;
  readonly kind: 'document-overflow' | 'viewport-overflow' | 'container-clip' | 'element-overflow';
  readonly detail: string;
}

/** Options controlling tolerances and checks in `evaluateBoxContainment`. */
export interface BoxContainmentProbeOptions {
  readonly tolerancePx?: number; readonly checkContainerBounds?: boolean; readonly checkElementScrollOverflow?: boolean;
}

/** Structured RFC-005 box-containment probe report. */
export interface BoxContainmentReport {
  readonly ok: boolean; readonly checkedCount: number;
  readonly viewport: BoxViewportMetrics; readonly violations: readonly BoxContainmentViolation[];
}

/** Options accepted by `probeBoxContainment`. */
export interface ProbeBoxContainmentRunnerOptions extends BoxContainmentProbeOptions {
  readonly snapshot?: BoxContainmentProbeInput; readonly evaluate?: () => Promise<BoxContainmentProbeInput>;
}

const DEFAULT_SELECTORS: readonly string[] = [
  'button',
  'a[href]',
  'input',
  'select',
  '[role="tab"]',
  '[role="button"]',
];

/** Evaluates element geometry snapshots against RFC-005 horizontal overflow and container containment rules. */
export const evaluateBoxContainment = (
  input: BoxContainmentProbeInput,
  options: BoxContainmentProbeOptions = {},
): BoxContainmentReport => {
  const tolerance = options.tolerancePx ?? 1;
  const checkContainer = options.checkContainerBounds !== false;
  const checkElemScroll = options.checkElementScrollOverflow !== false;
  const violations: BoxContainmentViolation[] = [];

  if (input.viewport.documentScrollWidth > input.viewport.width + tolerance) {
    violations.push({
      selector: 'document.documentElement',
      kind: 'document-overflow',
      detail: `Document scrollWidth (${input.viewport.documentScrollWidth}px) exceeds viewport width (${input.viewport.width}px).`,
    });
  }

  let checkedCount = 0;
  for (const el of input.elements) {
    if (el.rect.width <= 0 || el.rect.height <= 0) continue;
    checkedCount += 1;

    if (el.rect.left < -tolerance || el.rect.right > input.viewport.width + tolerance) {
      violations.push({
        selector: el.selector,
        kind: 'viewport-overflow',
        detail: `Element bounds [${el.rect.left}..${el.rect.right}] exceed viewport [0..${input.viewport.width}].`,
      });
    }
    if (checkContainer && (el.clipped === true || (el.containerRect !== undefined && (
      el.rect.left < el.containerRect.left - tolerance || el.rect.right > el.containerRect.right + tolerance ||
      el.rect.top < el.containerRect.top - tolerance || el.rect.bottom > el.containerRect.bottom + tolerance
    )))) {
      violations.push({
        selector: el.selector,
        kind: 'container-clip',
        detail: `Element "${el.selector}" overflows or is clipped by its parent container.`,
      });
    }
    if (checkElemScroll && el.scrollWidth !== undefined && el.clientWidth !== undefined && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + tolerance) {
      violations.push({
        selector: el.selector,
        kind: 'element-overflow',
        detail: `Element scrollWidth (${el.scrollWidth}px) exceeds clientWidth (${el.clientWidth}px).`,
      });
    }
  }

  return {
    ok: violations.length === 0,
    checkedCount,
    viewport: input.viewport,
    violations,
  };
};

/** Builds a zero-dependency browser JS evaluation expression collecting `BoxContainmentProbeInput`. */
export const buildBoxContainmentEvalExpression = (selectors: readonly string[] = DEFAULT_SELECTORS): string => {
  const joined = JSON.stringify(selectors.join(','));
  return `(() => {
    const nodes = Array.from(document.querySelectorAll(${joined}));
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight, documentScrollWidth: document.documentElement ? document.documentElement.scrollWidth : window.innerWidth },
      elements: nodes.flatMap((el, idx) => {
        const r = el.getBoundingClientRect();
        if (el !== document.activeElement && (el.matches('.skip-link, [data-skip-link], .sr-only') || r.bottom <= 0 || r.right <= 0)) {
          return [];
        }
        const p = el.parentElement ? el.parentElement.getBoundingClientRect() : null;
        return [{
          selector: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '[' + idx + ']',
          tagName: el.tagName.toLowerCase(),
          rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
          containerRect: p ? { left: p.left, top: p.top, right: p.right, bottom: p.bottom, width: p.width, height: p.height } : undefined,
          scrollWidth: el.scrollWidth, clientWidth: el.clientWidth
        }];
      })
    };
  })()`;
};

/** Runs the RFC-005 box-containment DOM probe using an injected browser `evaluate` callback or geometry `snapshot`. */
export const probeBoxContainment = async (options: ProbeBoxContainmentRunnerOptions): Promise<BoxContainmentReport> => {
  const input = options.snapshot ?? (options.evaluate ? await options.evaluate() : undefined);
  if (!input) throw new Error('probeBoxContainment requires either a geometry snapshot or an evaluate() callback.');
  return evaluateBoxContainment(input, options);
};
