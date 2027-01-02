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
} from './uiVerificationCdp.ts';
import { UI_GATE_ERROR_REGISTRY, UiGateError } from './uiGateErrors.ts';

const KNOWN_CODES: readonly UiGateErrorCode[] = Object.values(UI_GATE_ERROR_REGISTRY).map((d) => d.code);

/** Validates the top-level 4-tier UI gate spec shape. */
export const checkUiGateSpec = (spec: FourTierUiGateSpec): string | null => {
  if (spec.schemaVersion !== '1.0') return 'schemaVersion!=1.0';
  if (!/^https?:\/\//.test(spec.targetUrl)) return 'invalid targetUrl';
  if (!spec.tier1.length || !spec.tier3Matrix.length || !spec.tier4Drags.length || !spec.tier4Contrast.length) return 'empty tier';
  return null;
};

/** Validates tier-2 boundary thresholds. */
export const checkUiGateBounds = (b: FourTierUiGateSpec['tier2']): string | null => {
  if (!Number.isFinite(b.minWidthPx) || b.minWidthPx < 320) return 'minWidthPx<320';
  if (b.zeroValue !== 0) return 'zeroValue!=0';
  if (!Number.isFinite(b.minMax[0]) || !Number.isFinite(b.minMax[1]) || b.minMax[0] >= b.minMax[1]) return 'minMax';
  return null;
};

/** Executes a single UI gate check and records a structured `UiGateFinding`. */
const execUiGateCheck = async (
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
        ? {
          tier,
          id,
          ok: true,
          detail: r.detail ?? 'ok',
        }
        : {
          tier,
          id,
          ok: false,
          code: failCode,
          detail: r.detail ?? UI_GATE_ERROR_REGISTRY[failCode].defaultMessage,
        },
    );
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    const code = err instanceof UiGateError ? err.code : (KNOWN_CODES.find((c) => detail.startsWith(`${c}:`)) ?? catchCode);
    findings.push({
      tier,
      id,
      ok: false,
      code,
      detail,
    });
  }
};

/** Runs one Tier-4 pointer drag check and validates observed bounds. */
const runUiDragCheck = async (
  d: Tier4PointerDragCheck,
  runner: FourTierUiGateRunner,
  targetUrl: string,
): Promise<TierExecutionOutcome> => {
  const res = await runner.runTier4Drag(d, buildCdpPointerDragSequence(d.startX, d.startY, d.endX, d.endY, d.steps), targetUrl);
  const v = res.observedValue;
  const oob = v !== undefined && ((d.expectedMinValue !== undefined && v < d.expectedMinValue) || (d.expectedMaxValue !== undefined && v > d.expectedMaxValue));
  return oob ? { ok: false, detail: `value ${v} oob` } : res;
};

/** Runs one Tier-4 light/dark shadow contrast check. */
const runUiContrastCheck = async (
  c: Tier4ContrastSample,
  runner: FourTierUiGateRunner,
  targetUrl: string,
): Promise<TierExecutionOutcome> => {
  const live = runner.sampleTier4Contrast ? await runner.sampleTier4Contrast(c, targetUrl) : c;
  const [checked] = assertLightDarkShadowContrast([{
    ...c,
    foreground: live.foreground,
    background: live.background,
  }]);
  return { ok: true, detail: `${c.mode} ${checked?.ratio ?? 0}:1` };
};

/** Aggregates findings into a frozen `FourTierUiGateReport`. */
export const toUiGateReport = (targetUrl: string, findings: readonly UiGateFinding[]): FourTierUiGateReport => {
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

/** Grouped async check runners for the 4-tier UI verification gate. */
export const UI_GATE_RUNNERS = Object.freeze({
  execUiGateCheck,
  runUiDragCheck,
  runUiContrastCheck,
});
