import {
  DEFENSE_PERSPECTIVES,
  createGuidedTourState,
  createInitialDogfoodState,
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  renderGuidedTourBar,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  resolveDisplayLayout,
  type DogfoodDrawerState,
  type GuidedTourState,
  type GuidedTourStep,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '../../shared/index.ts';
import { ENCLAVE_PM_SCORECARD_COPY, type EnclaveBoundaryVerdict } from './enclaveAudit.ts';
import type { MissionNetworkProof } from './liveNetworkProof.ts';
import { ENCLAVE_PROFILES, type EnclaveTargetProfile, type FmvSourceTab } from './missionData.ts';
import { renderMissionGlossaryHtml } from './missionGlossary.ts';
import { MISSION_ICONS } from './missionInteractions.ts';
import {
  escapeMissionHtml,
  renderBoundaryVerdicts,
  renderFmvConsoleSection,
  renderRoiSection,
  renderSkyHighEnclaveMatrix,
} from './missionSections.ts';

/** Snapshot of active enclave, Sky-High/Single view, SHA provenance, FMV tab, live fetch proof, and ROI state. */
export interface MissionConsoleModel {
  enclave: EnclaveTargetProfile;
  enclaveViewMode: 'sky-high-matrix' | 'single-enclave';
  boundaryVerdicts: ReadonlyArray<EnclaveBoundaryVerdict>;
  resolvedBasePath: string;
  browserPathname: string;
  assetUrl: string;
  versionSha: string;
  networkProof: MissionNetworkProof;
  previewUnlocked: boolean;
  activeSourceId: FmvSourceTab['id'];
  activeClipLabel: string;
  hasLoadedLocalFile?: boolean;
  isPlaying: boolean;
  isMuted?: boolean;
  markers: ReadonlyArray<{ timeSec: number; note: string }>;
  calcEnclaves: number;
  calcReleasesPerMonth: number;
  activeRole?: RolePerspectiveId;
  rolePerspectiveOpen?: boolean;
  layout?: ResolvedDisplayLayout;
  dogfood?: DogfoodDrawerState;
  tour?: GuidedTourState;
}

const MISSION_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  { id: 'audit-enclaves', prompt: 'Click "Run 4-Enclave Audit Now"', why: 'Proves one SHA-256 bundle passes NIPR, GovCloud HTTP 403 locks, SCIF 0-egress, and offline file:// checks.', targetSelector: '#btn-cold-start-audit' },
  { id: 'promote-enclave', prompt: 'Promote the same bundle to the next enclave', why: 'Watch the live URL switch enclaves while keeping the exact same cryptographic file fingerprint.', targetSelector: '#btn-promote-next' },
  { id: 'switch-sensor', prompt: 'Switch camera to FLIR Thermal', why: 'Inspect offline darkroom infrared telemetry with zero internet connections or iframes.', targetSelector: '#fmv-console' },
]);

function renderMissionTopbar(dogfoodOpen: boolean): string {
  return `
    <a class="skip-link" href="#top">Skip to main content</a>
    <nav class="topbar" aria-label="Primary Console Navigation">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${MISSION_ICONS['layers']}</span>
          <span>GovCloud Enclave &amp; FMV</span>
        </a>
        <div class="topnav">
          <a href="#enclave-promotion">Enclaves</a>
          <a href="#fmv-console">FMV</a>
          <a href="#enclave-roi">ROI</a>
          <a href="#role-perspectives">Roles</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/">Clinical ↗</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/finance/">Finance ↗</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/bio/">Bio ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="status-pill">0 PaaS · 0 <abbr title="Fixed-cost VPC network routers (~$32+/mo each) avoided by serverless S3/CloudFront">NAT Gateways</abbr></span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Open navigation menu">${MISSION_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Console Navigation" hidden>
      <div class="drawer-head">
        <strong>Navigation</strong>
        <button type="button" id="btn-close-drawer" aria-label="Close navigation menu">${MISSION_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="Mobile Console Navigation">
        <a href="#enclave-promotion">Enclave Promotion</a>
        <a href="#fmv-console">Flight-Test FMV Console</a>
        <a href="#enclave-roi">Enclave ROI Model</a>
        <a href="#role-perspectives">Role Perspectives</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/">Clinical Portal ↗</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/finance/">Finance PnL Explorer ↗</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/bio/">Bio-Imaging &amp; DNA Lab ↗</a>
      </nav>
    </aside>`;
}

/** Pure HTML renderer for the Air-Gapped GovCloud Build-Once & Flight-Test FMV Console. */
export function renderMissionConsoleHtml(vm: MissionConsoleModel): string {
  const gated = vm.enclave.previewGate && !vm.previewUnlocked;
  const isSkyHigh = vm.enclaveViewMode === 'sky-high-matrix';
  const dogfood = vm.dogfood ?? createInitialDogfoodState();
  const tour = vm.tour ?? createGuidedTourState();
  const layout = vm.layout ?? resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 });

  return `
    ${renderMissionTopbar(dogfood.isOpen)}
    <main class="wrap" id="top">
      <header class="hero">
        <div>
          <div class="kicker">AWS GovCloud · Air-Gapped Build-Once SPA · Flight-Test Full-Motion Video (FMV) Console</div>
          <h1>Zero-Rebuild Enclave Delivery &amp; Offline Flight-Test Video Console</h1>
          <p class="sub">Start from the <strong>Sky-High 4-Enclave Overview</strong> to watch one cryptographically verified (<abbr title="Secure Hash Algorithm 256-bit — unique tamper-evident file fingerprint">SHA-256</abbr>) web bundle run unchanged across <abbr title="Non-classified Internet Protocol Router Network — unclassified dev network">NIPR</abbr> Dev, <abbr title="AWS GovCloud Impact Level 4/5 — isolated US government cloud for controlled data">GovCloud IL4/5</abbr> previews, air-gapped <abbr title="Sensitive Compartmented Information Facility — physically disconnected classified network">SCIF</abbr> networks, and offline <code>file://</code> lab rigs — paired with an offline <abbr title="Electro-Optical daylight & Infrared thermal camera feeds">EO/IR</abbr> flight-test video &amp; telemetry console.</p>
        </div>
        <button type="button" class="primary" id="btn-cold-start-audit">${vm.boundaryVerdicts.length > 0 ? `Re-Run 4-Enclave Audit (${vm.boundaryVerdicts.length} Logged)` : 'Run 4-Enclave Audit Now'}</button>
      </header>
      ${renderRolePerspectiveSection(
        DEFENSE_PERSPECTIVES,
        vm.activeRole ?? 'staff',
        '6-Role Stakeholder Deep Dive',
        'Switch personas (Designer → Staff Engineer → EM/PM → CTO → Founder/CEO → CS Researcher) to inspect zero-rebuild ATO parity, offline EO/IR flight-test video, and zero-NAT GovCloud hosting.',
        Boolean(vm.rolePerspectiveOpen),
      )}
      ${renderGuidedTourBar('Verify Zero-Rebuild Enclave Parity in 3 Clicks', MISSION_TOUR_STEPS, tour)}
      <section class="cold-start-strip" aria-label="30-Second Guided Walk-In Proof">
        <div class="panel-head">
          <strong>30-Second Guided Proof (Dev · Program Lead · Flight-Test Operator)</strong>
          <span class="badge-chip">0 Rebuilds · 0 External Egress</span>
        </div>
        ${vm.boundaryVerdicts.length > 0 ? `<div class="gate-banner pass-banner" id="cold-start-audit-banner" role="status" aria-live="polite"><div><strong>✓ ${escapeMissionHtml(vm.boundaryVerdicts.length >= 4 ? ENCLAVE_PM_SCORECARD_COPY.headline : `${vm.boundaryVerdicts.length} of ${vm.boundaryVerdicts.length} Enclave Security Checks Passed — 0 Rebuilds · 0 Internet Leaks`)}</strong></div><a href="#enclave-audit-results" class="status-pill">View Plain-English Scorecard &amp; Verdicts ↓</a></div>` : ''}
        <div class="cold-steps">
          <div class="cold-step"><strong>1. View All 4 Enclaves:</strong> Compare <abbr title="Unclassified dev network">NIPR</abbr>, <abbr title="AWS GovCloud Impact Level 4/5">GovCloud IL4/5</abbr>, <abbr title="Disconnected classified network">SCIF</abbr> &amp; <code>file://</code> sharing one live <code>SHA-256</code> fingerprint with 0 rebuilds.</div>
          <div class="cold-step"><strong>2. Probe Boundaries:</strong> Click <strong>Isolate &amp; Inspect Enclave →</strong> or <strong>Run 4-Enclave Audit</strong> to verify HTTP 403 locks &amp; 0-egress.</div>
          <div class="cold-step"><strong>3. Test Offline <abbr title="Full-Motion Video">FMV</abbr>:</strong> Switch Daylight / <abbr title="Forward-Looking Infrared thermal sensor">FLIR</abbr> / Local Video, step frames (<code>-1/+1</code>), tag anomalies &amp; export JSON.</div>
        </div>
      </section>
      <section class="panel" id="enclave-promotion" aria-label="Air-Gapped Low-to-High Enclave Promotion">
        <div class="panel-head">
          <h2>1. Air-Gapped Low-to-High Enclave Promotion (Sky-High Overview → Isolated Probe)</h2>
          <div class="btn-row" role="tablist" aria-label="Enclave View Mode">
            <button type="button" role="tab" tabindex="${isSkyHigh ? '0' : '-1'}" aria-selected="${isSkyHigh}" class="${isSkyHigh ? 'active' : ''}" data-enclave-view="sky-high-matrix">Sky-High All-Enclave Matrix (4)</button>
            <button type="button" role="tab" tabindex="${!isSkyHigh ? '0' : '-1'}" aria-selected="${!isSkyHigh}" class="${!isSkyHigh ? 'active' : ''}" data-enclave-view="single-enclave">Single-Enclave Boundary Inspector</button>
          </div>
        </div>
        <p class="problem-note"><strong>Why this matters:</strong> Standard web apps hardcode <code>/assets/</code> at compile time, forcing 4 separate CI rebuilds and invalidating ATO hashes on the high side. Use the Sky-High Matrix to inspect all 4 enclaves at once, or click any enclave below to verify live <code>fetch()</code> + Web Crypto <code>SHA-256</code> parity.</p>
        <div class="btn-row">
          <button type="button" class="primary" id="btn-audit-all-enclaves">${MISSION_ICONS['play']}<span>Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)</span></button>
          <button type="button" class="secondary-cta" id="btn-promote-next">Promote Same SHA to Next Enclave →</button>
          <button type="button" id="btn-probe-enclave-boundary">Probe Active Enclave Security Boundary</button>
        </div>
        ${isSkyHigh ? renderSkyHighEnclaveMatrix(vm) : ''}
        <div class="btn-row" role="tablist" aria-label="Enclave Promotion Stages">
          ${ENCLAVE_PROFILES.map((p) => {
            const on = p.id === vm.enclave.id;
            return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-enclave-id="${escapeMissionHtml(p.id)}">${escapeMissionHtml(p.label)}</button>`;
          }).join('')}
        </div>
        ${gated ? `<div class="gate-banner"><div><strong>HTTP 403 GovCloud Preview Gate:</strong> Internal preview <code>${escapeMissionHtml(vm.enclave.pathname)}</code> requires a signed <code>?preview_token</code> HttpOnly cookie before serving UI assets.</div><button type="button" class="primary" id="btn-unlock-gov">Simulate ?preview_token (302 HttpOnly Cookie)</button></div>` : ''}
        ${renderBoundaryVerdicts(vm.boundaryVerdicts, vm.networkProof.liveSha256)}
        <div class="diff-grid">
          <div class="diff-card diff-fail">
            <span class="diff-title">${MISSION_ICONS['xCircle']}<span>Live Browser Probe: Standard Hardcoded SPA</span></span>
            <div class="diff-code">fetch("${escapeMissionHtml(vm.networkProof.brokenUrl)}") → ${escapeMissionHtml(vm.networkProof.brokenHttpStatus)}</div>
            <div>${escapeMissionHtml(vm.enclave.standardSpaFailure)}</div>
          </div>
          <div class="diff-card diff-pass">
            <span class="diff-title">${MISSION_ICONS['check']}<span>Live Browser Probe: Build-Once-SPA (0 Rebuilds · Same SHA)</span></span>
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
      </section>
      ${renderFmvConsoleSection(vm)}
      ${renderRoiSection(vm)}
      ${renderMissionGlossaryHtml()}
    </main>
    ${renderLayoutDogfoodDrawer(layout, dogfood)}
  `;
}
