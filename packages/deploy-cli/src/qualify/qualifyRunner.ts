import { DEFAULT_RETRY_DELAY_MS } from '@build-once-spa/contracts/governance';
import { buildBoxContainmentEvalExpression, evaluateBoxContainment } from '../browser/boxContainmentProbe.ts';
import type { CdpSession } from '../browser/cdpSession.ts';
import { buildHydrationStabilityEvalExpression, evaluateHydrationStabilityProbe } from '../browser/hydrationStabilityProbe.ts';
import { scanDistArtifactPurity } from './artifactPurityProbe.ts';
import {
  checkQualifyVersionSha, evalCdpJson, openQualifyCdpSession, parseQualifySnapshots,
} from './qualifyCdpHelper.ts';
import { DEFAULT_QUALIFY_THRESHOLDS, QUALIFY_VIEWPORTS } from './qualifyDefaults.ts';
import type {
  QualifyOptions, QualifyReport, QualifyThresholds, QualifyViewport, RouteQualifyResult,
} from './types.ts';
import { buildUxFloorEvalExpression, evaluateUxFloorMetrics } from './uxFloorProbe.ts';

const INPUT_FEEDBACK_EXPR = `new Promise((resolve) => {
  const target = document.querySelector('button, a[href], [role="button"]');
  if (!target) { resolve(null); return; }
  const start = performance.now();
  target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  requestAnimationFrame(() => resolve(Math.round(performance.now() - start)));
})`;

const qualifyRouteViewport = async (
  session: CdpSession,
  baseUrl: string,
  route: string,
  vp: QualifyViewport,
  thresholds: QualifyThresholds,
  options: QualifyOptions,
): Promise<RouteQualifyResult> => {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const settleMs = options.settleMs ?? DEFAULT_RETRY_DELAY_MS;

  await session.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width, height: vp.height, deviceScaleFactor: vp.isMobile ? 2 : 1, mobile: vp.isMobile,
  });
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: vp.colorScheme }],
  });

  const c0 = session.consoleErrors.length;
  const p0 = session.pageErrors.length;
  const h0 = session.failedResponses.length;
  const t0 = Date.now();

  await session.send('Page.navigate', { url: new URL(route, baseUrl).toString() });
  await session.waitForLoad(timeoutMs);
  if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs));
  const routeTransitionMs = Date.now() - t0;

  const boxRaw = await evalCdpJson(session, buildBoxContainmentEvalExpression());
  const hydRaw = await evalCdpJson(session, buildHydrationStabilityEvalExpression());
  const uxRaw = await evalCdpJson(session, buildUxFloorEvalExpression({
    minTargetPx: vp.minTargetPx, minProseCh: thresholds.minProseCh, maxProseCh: thresholds.maxProseCh,
    ...(options.stateProbes ? { stateProbes: options.stateProbes } : {}),
  }));
  const fbRaw = await evalCdpJson(session, INPUT_FEEDBACK_EXPR, true);

  const parsed = parseQualifySnapshots({ box: boxRaw, hydration: hydRaw, ux: uxRaw });
  const boxReport = evaluateBoxContainment(parsed.box, { tolerancePx: 1 });
  const hydrationReport = evaluateHydrationStabilityProbe(parsed.hydration, {
    maxCls: thresholds.maxCls, maxFooterJumpPx: thresholds.maxFooterJumpPx,
  });

  const { metrics, violations } = evaluateUxFloorMetrics({
    dom: parsed.ux,
    boxReport,
    hydrationReport,
    inputFeedbackMs: typeof fbRaw === 'number' ? fbRaw : null,
    routeTransitionMs,
    consoleErrorCount: session.consoleErrors.length - c0,
    pageErrorCount: session.pageErrors.length - p0,
    httpErrorCount: session.failedResponses.length - h0,
    minTargetPx: vp.minTargetPx,
    thresholds,
  });

  return {
    route,
    viewport: vp.name,
    ok: violations.length === 0,
    metrics,
    violations,
  };
};

/** Executes pre-flight release qualification across artifact purity, SHA, and UX floor probes. */
export const runQualify = async (options: QualifyOptions): Promise<QualifyReport> => {
  const thresholds: QualifyThresholds = { ...DEFAULT_QUALIFY_THRESHOLDS, ...options.thresholds };
  const routes = options.routes && options.routes.length > 0 ? options.routes : ['/'];
  const vpNames = options.viewports && options.viewports.length > 0
    ? options.viewports
    : (['desktop-dark', 'desktop-light', 'mobile'] as const);

  const artifactPurity = options.distDir
    ? await scanDistArtifactPurity(options.distDir, {
      ...(options.allowMockPatterns ? { allowMockPatterns: options.allowMockPatterns } : {}),
    })
    : undefined;
  const shaCheck = options.expectedSha ? await checkQualifyVersionSha(options.url, options.expectedSha) : undefined;

  const { session, cleanup } = await openQualifyCdpSession(options.timeoutMs ?? 20_000);
  const routeResults: RouteQualifyResult[] = [];

  try {
    await session.send('Page.enable');
    await session.send('Runtime.enable');
    await session.send('Network.enable');

    for (const route of routes) {
      for (const vpName of vpNames) {
        routeResults.push(await qualifyRouteViewport(session, options.url, route, QUALIFY_VIEWPORTS[vpName], thresholds, options));
      }
    }
  } finally {
    await cleanup();
  }

  const routeViolations = routeResults.reduce((sum, r) => sum + r.violations.length, 0);
  const purityViolations = artifactPurity ? artifactPurity.findings.length : 0;
  const shaViolations = shaCheck && !shaCheck.ok ? 1 : 0;
  const totalViolations = routeViolations + purityViolations + shaViolations;

  return {
    ok: totalViolations === 0, url: options.url, timestamp: new Date().toISOString(),
    ...(shaCheck ? { shaCheck } : {}), ...(artifactPurity ? { artifactPurity } : {}),
    routes: routeResults, totalViolations, thresholds,
  };
};
