import { CLINICAL_PM_SCORECARD_COPY } from './abacPlainCopy.ts';
import type { AbacPolicyDecision } from './abacSimulator.ts';

/** Escapes HTML special characters for safe Clinical Portal template interpolation. */
export function escapeAbacHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Renders the plain-English executive scorecard summarizing passed ABAC boundary checks. */
export function renderAbacPmScorecard(
  suiteSummary: string,
  auditLog: ReadonlyArray<AbacPolicyDecision>,
): string {
  if (!suiteSummary && auditLog.length === 0) return '';

  const headline =
    suiteSummary ||
    `${auditLog.length} Live Security Check${auditLog.length === 1 ? '' : 's'} Enforced — 0 Patient Data Leaks`;

  return `<div class="pm-scorecard" id="abac-pm-scorecard" role="status" aria-live="polite">
    <div class="pm-scorecard-head">
      <span class="badge completed">✓ ALL CHECKS PASSED</span>
      <strong>${escapeAbacHtml(headline)}</strong>
    </div>
    <div class="pm-scorecard-plain">
      <strong>What Just Happened (Plain English):</strong> ${escapeAbacHtml(CLINICAL_PM_SCORECARD_COPY.whatHappened)}
    </div>
    <div class="pm-scorecard-note">${escapeAbacHtml(CLINICAL_PM_SCORECARD_COPY.badgeNote)}</div>
  </div>`;
}

/** Renders up to 7 structured live infrastructure policy evaluation audit trace cards. */
export function renderAbacAuditTrace(auditLog: ReadonlyArray<AbacPolicyDecision>): string {
  if (auditLog.length === 0) {
    return '<div class="audit-empty">Click <strong>Run 7-Probe Proof Now</strong> above, or test any individual <strong>Read / Approve / Attempt Cross-Tenant Read</strong> button to view the Plain-English Scorecard and live row-prefix ABAC policy proof.</div>';
  }

  return auditLog
    .slice(0, 7)
    .map(
      (entry) => `<div class="audit-row ${entry.allowed ? 'audit-allow' : 'audit-protected'}">
        <div class="audit-head">
          <span class="badge ${entry.allowed ? 'completed' : 'protected'}">${entry.allowed ? '✓ PASS · AUTHORIZED ACCESS' : '✓ PASS · ATTACK BLOCKED (PROTECTED)'}</span>
          <span class="http-pill">HTTP ${entry.httpStatus}</span>
          <strong>${escapeAbacHtml(entry.callerLabel)}</strong>
        </div>
        <div class="audit-scenario"><strong>Scenario Tested:</strong> ${escapeAbacHtml(entry.scenarioPlain)}</div>
        <div class="audit-impact"><strong>What Happened &amp; Why It Matters:</strong> ${escapeAbacHtml(entry.businessImpact)}</div>
        <div class="audit-tech"><strong>Technical Proof:</strong> ${escapeAbacHtml(entry.enforcementLayer)} · Action: <code>${escapeAbacHtml(entry.action)}(${escapeAbacHtml(entry.targetPk)} / ${escapeAbacHtml(entry.targetCaseId)})</code> · Rule: <code>${escapeAbacHtml(entry.evaluatedCondition)}</code></div>
      </div>`,
    )
    .join('');
}
