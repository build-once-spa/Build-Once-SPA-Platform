import { sampleContinuousScaleSteps } from '@openwebclient/ui-chrome/layout';
import { scaleToContainerWidth, type DisplayMatrixController } from '../display-matrix/index.ts';
import type { ContainmentSweepResult, DogfoodRootLike } from './types.ts';

const SWEEP_SCALES: ReadonlyArray<number> = sampleContinuousScaleSteps(5).map((step) => step.scale);

const countDomBoxViolations = (rootEl: Pick<DogfoodRootLike, 'querySelectorAll'>): number => {
  let violations = 0;

  Array.from(rootEl.querySelectorAll<HTMLElement>('.panel, .kv-box, .diff-card, .role-card, .role-metric, button')).forEach((el) => {
    if (el.hidden || el.closest('[hidden]') || el.closest('#layout-dogfood-drawer')) return;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    if (style.overflowX === 'auto' || style.overflowX === 'scroll' || style.textOverflow === 'ellipsis') return;

    const r = el.getBoundingClientRect();
    if (r.width <= 0.5 || r.height <= 0.5) return;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) violations += 1;
  });

  return violations;
};

/** Runs an interactive 5-breakpoint 0 -> 1 containment sweep against the live DOM and restores prior strictBinding state. */
export const runLiveContainmentSweep = (
  rootEl: Pick<DogfoodRootLike, 'querySelectorAll'>,
  controller: DisplayMatrixController,
): ContainmentSweepResult => {
  const prevLayout = controller.getLayout();
  const prevDevice = controller.getDeviceContext();
  const samples: Array<{
    scale01: number;
    widthPx: number;
    mode: ReturnType<DisplayMatrixController['getLayout']>['mode'];
    violations: number;
  }> = [];

  controller.setStrictBinding(false);
  controller.setOverrideMode(null);

  for (const s of SWEEP_SCALES) {
    const resolved = controller.setOverrideScale(s);
    const violations = countDomBoxViolations(rootEl);
    samples.push({
      scale01: s,
      widthPx: scaleToContainerWidth(s),
      mode: resolved.mode,
      violations,
    });
  }

  controller.setOverrideScale(null);
  controller.setDeviceContext(prevDevice);
  controller.setStrictBinding(prevLayout.strictBinding);

  const violationCount = samples.reduce((acc, item) => acc + item.violations, 0);
  const passed = violationCount === 0;
  const summary = passed
    ? `PASS: ${samples.length}/${samples.length} breakpoints (320px..1920px) · 0 box-containment leaks`
    : `FAIL: ${violationCount} containment leak(s) detected across ${samples.length} breakpoints`;

  return {
    samplesTested: samples.length,
    violationCount,
    passed,
    summary,
    samples,
  };
};
