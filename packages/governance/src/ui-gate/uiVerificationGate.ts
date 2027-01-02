import type {
  FourTierUiGateReport,
  FourTierUiGateRunner,
  FourTierUiGateSpec,
  Tier4ContrastSample,
  Tier4PointerDragCheck,
  TierExecutionOutcome,
  UiGateErrorCode,
  UiGateFinding,
  UiVerificationTier,
} from './types.ts';
import {
  assertLightDarkShadowContrast,
  buildCdpPointerDragSequence,
  buildMediaEmulationParams,
} from './uiVerificationCdp.ts';
import { UI_GATE_ERROR_REGISTRY, UiGateError } from './uiGateErrors.ts';

const KNOWN_CODES: readonly UiGateErrorCode[] = Object.values(UI_GATE_ERROR_REGISTRY).map((d) => d.code);

const checkSpec = (spec: FourTierUiGateSpec): string | null => {
  if (spec.schemaVersion !== '1.0') return 'schemaVersion!=1.0';
  if (!/^https?:\/\//.test(spec.targetUrl)) return 'invalid targetUrl';
  if (!spec.tier1.length || !spec.tier3Matrix.length || !spec.tier4Drags.length || !spec.tier4Contrast.length) return 'empty tier';
  return null;
};

const checkBounds = (b: FourTierUiGateSpec['tier2']): string | null => {
  if (!Number.isFinite(b.minWidthPx) || b.minWidthPx < 320) return 'minWidthPx<320';
  if (b.zeroValue !== 0) return 'zeroValue!=0';
  if (!Number.isFinite(b.minMax[0]) || !Number.isFinite(b.minMax[1]) || b.minMax[0] >= b.minMax[1]) return 'minMax';
  return null;
};

const execCheck = async (
  findings: UiGateFinding[],
  tier: UiVerificationTier,
  id: string,
  failCode: UiGateErrorCode,
  catchCode: UiGateErrorCode,
  fn: () => Promise<TierExecutionOutcome>,
): Promise<void> => {
  try {
    const r = await fn();
    findings.push(
      r.ok
        ? { tier, id, ok: true, detail: r.detail ?? 'ok' }
        : { tier, id, ok: false, code: failCode, detail: r.detail ?? UI_GATE_ERROR_REGISTRY[failCode].defaultMessage },
    );
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    const code = err instanceof UiGateError ? err.code : (KNOWN_CODES.find((c) => detail.startsWith(`${c}:`)) ?? catchCode);
    findings.push({ tier, id, ok: false, code, detail });
  }
};

const runDragCheck = async (
  d: Tier4PointerDragCheck,
  runner: FourTierUiGateRunner,
  targetUrl: string,
): Promise<TierExecutionOutcome> => {
  const res = await runner.runTier4Drag(d, buildCdpPointerDragSequence(d.startX, d.startY, d.endX, d.endY, d.steps), targetUrl);
  const v = res.observedValue;
  const oob = v !== undefined && ((d.expectedMinValue !== undefined && v < d.expectedMinValue) || (d.expectedMaxValue !== undefined && v > d.expectedMaxValue));
  return oob ? { ok: false, detail: `value ${v} oob` } : res;
};

const runContrastCheck = async (
  c: Tier4ContrastSample,
  runner: FourTierUiGateRunner,
  targetUrl: string,
): Promise<TierExecutionOutcome> => {
  const live = runner.sampleTier4Contrast ? await runner.sampleTier4Contrast(c, targetUrl) : c;
  const [checked] = assertLightDarkShadowContrast([{ ...c, foreground: live.foreground, background: live.background }]);
  return { ok: true, detail: `${c.mode} ${checked?.ratio ?? 0}:1` };
};

const toReport = (targetUrl: string, findings: readonly UiGateFinding[]): FourTierUiGateReport => {
  const passed = findings.filter((f) => f.ok).length;
  const failed = findings.length - passed;
  const errorCodes = [...new Set(findings.flatMap((f) => (f.code ? [f.code] : [])))];

  return Object.freeze({
    schemaVersion: '1.0',
    ok: failed === 0,
    exitCode: failed === 0 ? 0 : 1,
    targetUrl,
    findings: Object.freeze(findings),
    errorCodes: Object.freeze(errorCodes),
    summary: Object.freeze({ total: findings.length, passed, failed }),
  });
};

/** Runs the 4-tier UI verification gate (happy path, boundaries, cross-feature matrix, CDP drags & WCAG contrast). */
export const runFourTierUiVerificationGate = async (
  spec: FourTierUiGateSpec,
  runner: FourTierUiGateRunner,
): Promise<FourTierUiGateReport> => {
  const specErr = checkSpec(spec);
  if (specErr) return toReport(spec.targetUrl ?? '', [{ tier: 1, id: 'spec', ok: false, code: 'INVALID_SPEC', detail: specErr }]);

  const findings: UiGateFinding[] = [];

  for (const c of spec.tier1) {
    await execCheck(findings, 1, c.id, 'TIER1_HAPPY_PATH_FAILED', 'RUNNER_ERROR', () => runner.runTier1(c, spec.targetUrl));
  }

  const bErr = checkBounds(spec.tier2);
  if (bErr) findings.push({ tier: 2, id: 'tier2-boundary', ok: false, code: 'TIER2_BOUNDARY_FAILED', detail: bErr });
  else {
    await execCheck(findings, 2, 'tier2-boundary', 'TIER2_BOUNDARY_FAILED', 'TIER2_BOUNDARY_FAILED', () =>
      runner.runTier2Boundary(spec.tier2, buildMediaEmulationParams(spec.tier2), spec.targetUrl));
  }

  for (const s of spec.tier3Matrix) {
    await execCheck(findings, 3, s.id, 'TIER3_MATRIX_FAILED', 'RUNNER_ERROR', () => runner.runTier3Transition(s, spec.targetUrl));
  }

  for (const d of spec.tier4Drags) {
    await execCheck(findings, 4, d.id, 'TIER4_CDP_DRAG_FAILED', 'TIER4_CDP_DRAG_FAILED', () => runDragCheck(d, runner, spec.targetUrl));
  }

  for (const c of spec.tier4Contrast) {
    await execCheck(findings, 4, c.id, 'TIER4_CONTRAST_FAILED', 'TIER4_CONTRAST_FAILED', () => runContrastCheck(c, runner, spec.targetUrl));
  }

  return toReport(spec.targetUrl, findings);
};

/** Formats a `FourTierUiGateReport` into deterministic Markdown for PR checks and CI logs. */
export const formatFourTierUiGateMarkdown = (report: FourTierUiGateReport): string => {
  const rows = report.findings.map((f) => `| Tier ${f.tier} | \`${f.id}\` | ${f.ok ? 'PASS' : 'FAIL'} | ${f.code ?? '-'} | ${f.detail} |`);

  return [
    `## 4-Tier UI Verification Gate: ${report.ok ? 'PASS' : 'FAIL'} (exit ${report.exitCode})`,
    `- Schema: \`${report.schemaVersion}\` | Target: ${report.targetUrl} | Passed: ${report.summary.passed}/${report.summary.total} | Errors: ${report.errorCodes.join(', ') || 'none'}`,
    '| Tier | Check | Status | Code | Detail |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...rows,
  ].join('\n');
};
