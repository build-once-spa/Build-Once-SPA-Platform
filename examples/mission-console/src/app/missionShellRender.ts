import {
  actionStatusView,
  renderActionStatus,
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  SHELL_NAV_LABEL_KEY,
  resolveShellNavLabel,
  type GuidedTourStep,
  type ShellNavTranslator,
} from '#shared';
import { ENCLAVE_PROFILES } from '../shared/data/missionData.ts';
import { MISSION_ICONS } from '../components/missionInteractions.ts';
import {
  MISSION_SHELL_LABEL_KEY,
  resolveMissionShellLabel,
  type MissionShellTranslator,
} from './missionCopy.ts';
import type { MissionConsoleModel } from './missionRender.ts';
import {
  escapeMissionHtml,
  renderBoundaryVerdicts,
  renderSkyHighEnclaveMatrix,
} from '../routes/home/missionSections.ts';

/** Guided walkthrough steps for the Air-Gapped GovCloud & Flight-Test FMV Console. */
export const MISSION_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  {
    id: 'audit-enclaves',
    prompt: 'Click "Run 4-Enclave Audit Now"',
    why: 'Proves one SHA-256 bundle passes NIPR, Sovereign HTTP 403 locks, SCIF 0-egress, and offline file:// checks.',
    targetSelector: '#btn-cold-start-audit',
  },
  {
    id: 'promote-enclave',
    prompt: 'Promote the same bundle to the next enclave',
    why: 'Watch the live URL switch enclaves while keeping the exact same cryptographic file fingerprint.',
    targetSelector: '#btn-promote-next',
  },
  {
    id: 'switch-sensor',
    prompt: 'Switch camera to FLIR Thermal',
    why: 'Inspect offline darkroom infrared telemetry with zero internet connections or iframes.',
    targetSelector: '#fmv-console',
  },
]);

/** Renders the Mission Console topbar and mobile navigation drawer. */
export const renderMissionTopbar = (
  dogfoodOpen: boolean,
  tShell?: ShellNavTranslator,
  tMission?: MissionShellTranslator,
): string => {
  return `
    <a class="skip-link" href="#top">${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.SKIP_TO_MAIN, tShell)}</a>
    <nav class="topbar" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.PRIMARY_NAV_ARIA, tShell)}">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${MISSION_ICONS['layers']}</span>
          <span>${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.BRAND_TITLE, tMission)}</span>
        </a>
        <div class="topnav">
          <a href="#enclave-promotion">Enclaves</a>
          <a href="#fmv-console">FMV</a>
          <a href="#enclave-roi">ROI</a>
          <a href="#role-perspectives">Roles</a>
          <a href="https://build-once-spa-platform.web.app/">Clinical ↗</a>
          <a href="https://build-once-spa-platform.web.app/finance/">Finance ↗</a>
          <a href="https://build-once-spa-platform.web.app/bio/">Bio ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="status-pill">0 PaaS · 0 <abbr title="Fixed-cost VPC network routers (~$32+/mo each) avoided by serverless object storage and edge CDNs">NAT Gateways</abbr></span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.OPEN_MENU_ARIA, tShell)}">${MISSION_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.DRAWER_ARIA, tShell)}" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.DRAWER_TITLE, tShell)}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.CLOSE_MENU_ARIA, tShell)}">${MISSION_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.MOBILE_NAV_ARIA, tShell)}">
        <a href="#enclave-promotion">Enclave Promotion</a>
        <a href="#fmv-console">Flight-Test FMV Console</a>
        <a href="#enclave-roi">Enclave ROI Model</a>
        <a href="#role-perspectives">Role Perspectives</a>
        <a href="https://build-once-spa-platform.web.app/">Clinical Portal ↗</a>
        <a href="https://build-once-spa-platform.web.app/finance/">Finance PnL Explorer ↗</a>
        <a href="https://build-once-spa-platform.web.app/bio/">Bio-Imaging &amp; DNA Lab ↗</a>
      </nav>
    </aside>`;
};

/** Renders Section 1: Air-Gapped Low-to-High Enclave Promotion Matrix & Live fetch() Proof. */
export const renderEnclavePromotionSection = (
  vm: MissionConsoleModel,
  isSkyHigh: boolean,
  gated: boolean,
  tMission?: MissionShellTranslator,
): string => {
  const auditStatus = actionStatusView(vm.auditRunStamp);

  return `
      <section class="panel" id="enclave-promotion" aria-label="${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.ENCLAVE_SECTION_ARIA, tMission)}">
        <div class="panel-head">
          <h2>1. Air-Gapped Low-to-High Enclave Promotion (Sky-High Overview → Isolated Probe)</h2>
          <div class="btn-row" role="tablist" aria-label="${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_TABLIST_ARIA, tMission)}">
            <button type="button" role="tab" tabindex="${isSkyHigh ? '0' : '-1'}" aria-selected="${isSkyHigh}" class="${isSkyHigh ? 'active' : ''}" data-enclave-view="sky-high-matrix">${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_SKY_HIGH, tMission)}</button>
            <button type="button" role="tab" tabindex="${!isSkyHigh ? '0' : '-1'}" aria-selected="${!isSkyHigh}" class="${!isSkyHigh ? 'active' : ''}" data-enclave-view="single-enclave">${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_SINGLE, tMission)}</button>
          </div>
        </div>
        <p class="problem-note"><strong>Why this matters:</strong> Standard web apps hardcode <code>/assets/</code> at compile time, forcing 4 separate CI rebuilds and invalidating ATO hashes on the high side. Use the Sky-High Matrix to inspect all 4 enclaves at once, or click any enclave below to verify live <code>fetch()</code> + Web Crypto <code>SHA-256</code> parity.</p>
        <div class="btn-row">
          <button type="button" class="primary" id="btn-audit-all-enclaves">${MISSION_ICONS['play']}<span data-action-label>${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.AUDIT_ALL_BTN, tMission)}</span></button>
          <button type="button" class="secondary-cta" id="btn-promote-next">${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.PROMOTE_NEXT_BTN, tMission)}</button>
          <button type="button" id="btn-probe-enclave-boundary">${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.PROBE_BOUNDARY_BTN, tMission)}</button>
        </div>
        ${renderActionStatus('enclave-audit-status', auditStatus)}
        ${isSkyHigh ? renderSkyHighEnclaveMatrix(vm) : ''}
        <div class="btn-row" role="tablist" aria-label="${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.ENCLAVE_STAGES_TABLIST_ARIA, tMission)}">
          ${ENCLAVE_PROFILES.map((p) => {
    const on = p.id === vm.enclave.id;
    return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-enclave-id="${escapeMissionHtml(p.id)}">${escapeMissionHtml(p.label)}</button>`;
  }).join('')}
        </div>
        ${gated ? `<div class="gate-banner"><div><strong>HTTP 403 Sovereign Preview Gate:</strong> Internal preview <code>${escapeMissionHtml(vm.enclave.pathname)}</code> requires a signed <code>?preview_token</code> HttpOnly cookie before serving UI assets.</div><button type="button" class="primary" id="btn-unlock-gov">${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.UNLOCK_GOV_BTN, tMission)}</button></div>` : ''}
        ${renderBoundaryVerdicts(vm.boundaryVerdicts, vm.networkProof.liveSha256)}
        <div class="diff-grid">
          <div class="diff-card diff-fail">
            <span class="diff-title">${MISSION_ICONS['xCircle']}<span>${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.PROBE_FAIL_TITLE, tMission)}</span></span>
            <div class="diff-code">fetch("${escapeMissionHtml(vm.networkProof.brokenUrl)}") → ${escapeMissionHtml(vm.networkProof.brokenHttpStatus)}</div>
            <div>${escapeMissionHtml(vm.enclave.standardSpaFailure)}</div>
          </div>
          <div class="diff-card diff-pass">
            <span class="diff-title">${MISSION_ICONS['check']}<span>${resolveMissionShellLabel(MISSION_SHELL_LABEL_KEY.PROBE_PASS_TITLE, tMission)}</span></span>
            <div class="diff-code">fetch(resolvedBundle) → ${escapeMissionHtml(vm.networkProof.liveHttpStatus)} · ${(vm.networkProof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapeMissionHtml(vm.networkProof.liveSha256)}</div>
            <div>${escapeMissionHtml(vm.enclave.buildOnceProof)} · Live URL: <code>${escapeMissionHtml(vm.browserPathname)}</code></div>
          </div>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Live Browser Address Bar Path</span><span class="kv-val">${escapeMissionHtml(vm.browserPathname)}</span></div>
          <div class="kv-box"><span class="kv-label">Resolved Runtime Base Path</span><span class="kv-val">${escapeMissionHtml(vm.resolvedBasePath || '(relative ./ offline)')}</span></div>
          <div class="kv-box"><span class="kv-label">Stamped Commit (version.json)</span><span class="kv-val">${escapeMissionHtml(vm.versionSha)}</span></div>
          <div class="kv-box"><span class="kv-label">Enclave Security Posture</span><span class="kv-val">${escapeMissionHtml(vm.enclave.classificationTier)}</span></div>
        </div>
      </section>`;
};
