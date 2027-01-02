import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type {
  FourTierUiGateReport,
  FourTierUiGateRunner,
  FourTierUiGateSpec,
  UiGateFinding,
} from './types.ts';
import { buildMediaEmulationParams } from './uiVerificationCdp.ts';
import {
  UI_GATE_RUNNERS,
  checkUiGateBounds,
  checkUiGateSpec,
  toUiGateReport,
} from './uiVerificationGateHelpers.ts';

const { execUiGateCheck, runUiContrastCheck, runUiDragCheck } = UI_GATE_RUNNERS;

/** Runs the 4-tier UI verification gate (happy path, boundaries, cross-feature matrix, CDP drags & WCAG contrast). */
export const runFourTierUiVerificationGate = async (
  spec: FourTierUiGateSpec,
  runner: FourTierUiGateRunner,
): Promise<FourTierUiGateReport> => {
  const specErr = checkUiGateSpec(spec);
  if (specErr) return toUiGateReport(spec.targetUrl ?? '', [{
    tier: 1,
    id: 'spec',
    ok: false,
    code: 'INVALID_SPEC',
    detail: specErr,
  }]);

  const findings: UiGateFinding[] = [];

  for (const c of spec.tier1) {
    await execUiGateCheck(findings, 1, c.id, 'TIER1_HAPPY_PATH_FAILED', 'RUNNER_ERROR', () => runner.runTier1(c, spec.targetUrl));
  }

  const bErr = checkUiGateBounds(spec.tier2);
  if (bErr) findings.push({
    tier: 2,
    id: 'tier2-boundary',
    ok: false,
    code: 'TIER2_BOUNDARY_FAILED',
    detail: bErr,
  });
  else {
    await execUiGateCheck(findings, 2, 'tier2-boundary', 'TIER2_BOUNDARY_FAILED', 'TIER2_BOUNDARY_FAILED', () =>
      runner.runTier2Boundary(spec.tier2, buildMediaEmulationParams(spec.tier2), spec.targetUrl));
  }

  for (const s of spec.tier3Matrix) {
    await execUiGateCheck(findings, 3, s.id, 'TIER3_MATRIX_FAILED', 'RUNNER_ERROR', () => runner.runTier3Transition(s, spec.targetUrl));
  }

  for (const d of spec.tier4Drags) {
    await execUiGateCheck(findings, 4, d.id, 'TIER4_CDP_DRAG_FAILED', 'TIER4_CDP_DRAG_FAILED', () => runUiDragCheck(d, runner, spec.targetUrl));
  }

  for (const c of spec.tier4Contrast) {
    await execUiGateCheck(findings, 4, c.id, 'TIER4_CONTRAST_FAILED', 'TIER4_CONTRAST_FAILED', () => runUiContrastCheck(c, runner, spec.targetUrl));
  }

  return toUiGateReport(spec.targetUrl, findings);
};

/** Formats a `FourTierUiGateReport` into deterministic Markdown for PR checks and CI logs. */
export const formatFourTierUiGateMarkdown = (report: FourTierUiGateReport): string => {
  const rows = report.findings.map((f) => `| Tier ${f.tier} | \`${f.id}\` | ${f.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} | ${f.code ?? '-'} | ${f.detail} |`);

  return [
    `## 4-Tier UI Verification Gate: ${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} (exit ${report.exitCode})`,
    `- Schema: \`${report.schemaVersion}\` | Target: ${report.targetUrl} | Passed: ${report.summary.passed}/${report.summary.total} | Errors: ${report.errorCodes.join(', ') || 'none'}`,
    '| Tier | Check | Status | Code | Detail |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...rows,
  ].join('\n');
};
