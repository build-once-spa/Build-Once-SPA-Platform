import {
  DEFAULT_ARCHITECT_SITE_URL,
  DEFAULT_PLATFORM_REPO_URL,
  DEFAULT_SECURITY_PLANE_REPO_URL,
  escapeHtml,
} from '#shared';
import { ENCLAVE_PM_SCORECARD_COPY, type EnclaveBoundaryVerdict } from '#mission/features/enclave-audit/index';
import { renderFmvConsoleSection } from '#mission/features/fmv/index';
import { DEFENSE_COST_ROWS } from '#mission/shared/data/missionCatalog';
import { ENCLAVE_PROFILES, computeDefenseRoi } from '#mission/shared/data/missionData';
import { resolveMissionLabel } from './missionCopy.ts';
import type { MissionConsoleModel } from './types.ts';

export { renderFmvConsoleSection };

/** Escapes HTML special characters for safe template interpolation. */
export const escapeMissionHtml = escapeHtml;

/** Renders the Sky-High 4-Enclave overview grid showing identical SHA-256 parity. */
export const renderSkyHighEnclaveMatrix = (vm: MissionConsoleModel): string => {
  return `
    <div class="matrix-grid">
      ${ENCLAVE_PROFILES.map((p) => {
        const isCurrent = p.id === vm.enclave.id;
        return `<div class="matrix-card ${isCurrent ? 'matrix-active' : ''}">
          <div class="panel-head">
            <strong>${escapeMissionHtml(p.label)}</strong>
            <span class="badge-chip">${escapeMissionHtml(p.previewGate ? 'Edge 403 Gated' : p.protocol === 'file:' ? 'Offline file://' : 'Same SHA · 200')}</span>
          </div>
          <div class="matrix-meta">Tier: <strong>${escapeMissionHtml(p.classificationTier)}</strong></div>
          <div class="matrix-meta">Mount: <code>${escapeMissionHtml(p.pathname)}</code></div>
          <div class="matrix-meta">Artifact SHA-256: <code>${escapeMissionHtml(vm.networkProof.liveSha256)}</code> (0 rebuilds)</div>
          <button type="button" class="${isCurrent ? 'active' : ''}" data-enclave-id="${escapeMissionHtml(p.id)}">${resolveMissionLabel('mission.inspectEnclaveBtn')}</button>
        </div>`;
      }).join('')}
    </div>
  `;
};

const verdictBadgeLabel = (kind: EnclaveBoundaryVerdict['verdictKind']): string => {
  if (kind === 'authorized') return '✓ PASS · AUTHORIZED ACCESS';
  if (kind === 'airgap-protected') return '✓ PASS · 0 INTERNET LEAKS';
  return '✓ PASS · ATTACK BLOCKED (PROTECTED)';
};

const verdictHttpPill = (v: EnclaveBoundaryVerdict): string => {
  if (v.verdictKind === 'authorized') return 'HTTP 200';
  if (v.verdictKind === 'attack-blocked') return 'HTTP 403';
  return '0 Egress';
};

/** Renders the plain-English PM scorecard and active enclave security boundary probe verdicts. */
export const renderBoundaryVerdicts = (verdicts: ReadonlyArray<EnclaveBoundaryVerdict>, liveSha256?: string): string => {
  if (verdicts.length === 0) return '';

  const headline =
    verdicts.length >= 4
      ? ENCLAVE_PM_SCORECARD_COPY.headline
      : `${verdicts.length} of ${verdicts.length} Enclave Security Check${verdicts.length === 1 ? '' : 's'} Passed — 0 Rebuilds · 0 Internet Leaks`;
  const shaSegment = liveSha256 ? ` · SHA-256: <code>${escapeMissionHtml(liveSha256)}</code>` : '';

  return `<div class="audit-stack" id="enclave-audit-results" aria-live="polite" aria-atomic="false">
    <div class="pm-scorecard" id="enclave-pm-scorecard" role="status" aria-live="polite">
      <div class="pm-scorecard-head">
        <span class="audit-pass-badge">✓ ALL CHECKS PASSED</span>
        <strong>${escapeMissionHtml(headline)}</strong>
      </div>
      <div class="pm-scorecard-plain">
        <strong>What Just Happened (Plain English):</strong> ${escapeMissionHtml(ENCLAVE_PM_SCORECARD_COPY.whatHappened)}
      </div>
      <div class="pm-scorecard-note">${escapeMissionHtml(ENCLAVE_PM_SCORECARD_COPY.badgeNote)}</div>
    </div>
    ${verdicts
      .slice(0, 6)
      .map(
        (v) => `<div class="audit-item ${v.allowed ? 'audit-ok' : 'audit-protected'}">
          <div class="audit-head">
            <span class="${v.allowed ? 'audit-pass-badge' : 'audit-protected-badge'}">${verdictBadgeLabel(v.verdictKind)}</span>
            <span class="http-pill">${verdictHttpPill(v)}</span>
            <strong>${escapeMissionHtml(v.enclaveLabel)}</strong>
          </div>
          <div class="audit-scenario"><strong>Scenario Tested:</strong> ${escapeMissionHtml(v.scenarioPlain)}</div>
          <div class="audit-impact"><strong>What Happened &amp; Why It Matters:</strong> ${escapeMissionHtml(v.businessImpact)}</div>
          <div class="audit-tech"><strong>Technical Proof:</strong> Layer: ${escapeMissionHtml(v.enforcementLayer)} · Rule: <code>${escapeMissionHtml(v.evaluatedRule)}</code>${shaSegment}</div>
        </div>`,
      )
      .join('')}
  </div>`;
};

/** Renders the interactive enclave ROI calculator and defense before-vs-after breakdown. */
export const renderRoiSection = (vm: MissionConsoleModel): string => {
  const roi = computeDefenseRoi(vm.calcEnclaves, vm.calcReleasesPerMonth);

  return `
    <section class="panel" id="enclave-roi" aria-label="${resolveMissionLabel('mission.roiSectionAria')}">
      <h2>${resolveMissionLabel('mission.roiHeading')}</h2>
      <div class="calc-box">
        <div class="calc-inputs">
          <label>Target Enclaves (2–8 · NIPR / Sovereign IL4-5 / SCIF / Rigs): <strong id="calc-enclaves-val">${vm.calcEnclaves}</strong>
            <input id="calc-enclaves" type="range" min="2" max="8" step="1" value="${vm.calcEnclaves}" aria-valuetext="${vm.calcEnclaves} target enclaves (range 2 to 8)" />
          </label>
          <label>Releases / Month (2–24): <strong id="calc-releases-val">${vm.calcReleasesPerMonth}</strong>
            <input id="calc-releases" type="range" min="2" max="24" step="1" value="${vm.calcReleasesPerMonth}" aria-valuetext="${vm.calcReleasesPerMonth} releases per month (range 2 to 24)" />
          </label>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Eliminated Enclave Rebuilds / Yr</span><span class="kv-val save-txt" id="calc-rebuilds">${roi.avoidedRebuildsYr} rebuilds/yr avoided</span></div>
          <div class="kv-box"><span class="kv-label">Reclaimed Eng + ATO Review Time</span><span class="kv-val save-txt" id="calc-hours">${roi.savedHoursYr} hrs/yr (blended eng + ATO review)</span></div>
          <div class="kv-box"><span class="kv-label">Est. Annual Engineering + Review Savings</span><span class="kv-val save-txt" id="calc-dollars" aria-live="polite">$${roi.savedDollarsYr.toLocaleString()}/yr (@ $135/hr blended)</span></div>
        </div>
      </div>
      ${DEFENSE_COST_ROWS.map(
        (r) => `<div class="cost-row">
          <div><strong>${escapeMissionHtml(r.painPoint)}</strong></div>
          <div><span class="kv-label">Before</span>${escapeMissionHtml(r.beforeCost)}</div>
          <div><span class="kv-label">With This Architecture</span>${escapeMissionHtml(r.afterSolution)}</div>
          <div><span class="kv-label">Est. Impact</span><span class="save-txt">${escapeMissionHtml(r.annualSavings)}</span></div>
        </div>`,
      ).join('')}
      <div class="kv-box">
        <span class="kv-label">Architect &amp; Source Code</span>
        <span class="kv-val">Built by <a href="${DEFAULT_ARCHITECT_SITE_URL}" target="_blank" rel="noopener">${resolveMissionLabel('mission.architectLink')}</a> · <a href="${DEFAULT_PLATFORM_REPO_URL}" target="_blank" rel="noopener">${resolveMissionLabel('mission.platformRepoLink')}</a> · <a href="${DEFAULT_SECURITY_PLANE_REPO_URL}" target="_blank" rel="noopener">${resolveMissionLabel('mission.securityPlaneLink')}</a></span>
      </div>
    </section>
  `;
};
