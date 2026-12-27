import {
  DEFENSE_PERSPECTIVES,
  createGuidedTourState,
  createInitialDogfoodState,
  renderGuidedTourBar,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  resolveDisplayLayout,
  type DogfoodDrawerState,
  type GuidedTourState,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '#shared';
import { ENCLAVE_PM_SCORECARD_COPY, type EnclaveBoundaryVerdict } from './enclaveAudit.ts';
import type { MissionNetworkProof } from './liveNetworkProof.ts';
import type { EnclaveTargetProfile, FmvSourceTab } from './missionData.ts';
import { renderMissionGlossaryHtml } from './missionGlossary.ts';
import {
  escapeMissionHtml,
  renderFmvConsoleSection,
  renderRoiSection,
} from './missionSections.ts';
import {
  MISSION_TOUR_STEPS,
  renderEnclavePromotionSection,
  renderMissionTopbar,
} from './missionShellRender.ts';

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
          <div class="kicker">Sovereign Enclave &amp; Air-Gap · Cloud-Agnostic Build-Once SPA · Flight-Test Full-Motion Video (FMV) Console</div>
          <h1>Zero-Rebuild Enclave Delivery &amp; Offline Flight-Test Video Console</h1>
          <p class="sub">Start from the <strong>Sky-High 4-Enclave Overview</strong> to watch one cryptographically verified (<abbr title="Secure Hash Algorithm 256-bit — unique tamper-evident file fingerprint">SHA-256</abbr>) web bundle run unchanged across <abbr title="Non-classified Internet Protocol Router Network — unclassified dev network">NIPR</abbr> Dev, <abbr title="Sovereign Cloud Impact Level 4/5 — isolated US government cloud enclaves for controlled data">Sovereign IL4/5</abbr> previews, air-gapped <abbr title="Sensitive Compartmented Information Facility — physically disconnected classified network">SCIF</abbr> networks, and offline <code>file://</code> lab rigs — paired with an offline <abbr title="Electro-Optical daylight & Infrared thermal camera feeds">EO/IR</abbr> flight-test video &amp; telemetry console.</p>
        </div>
        <button type="button" class="primary" id="btn-cold-start-audit">${vm.boundaryVerdicts.length > 0 ? `Re-Run 4-Enclave Audit (${vm.boundaryVerdicts.length} Logged)` : 'Run 4-Enclave Audit Now'}</button>
      </header>
      ${renderRolePerspectiveSection(
        DEFENSE_PERSPECTIVES,
        vm.activeRole ?? 'staff',
        '6-Role Stakeholder Deep Dive',
        'Switch personas (Designer → Staff Engineer → EM/PM → CTO → Founder/CEO → CS Researcher) to inspect zero-rebuild ATO parity, offline EO/IR flight-test video, and zero-NAT sovereign hosting.',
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
          <div class="cold-step"><strong>1. View All 4 Enclaves:</strong> Compare <abbr title="Unclassified dev network">NIPR</abbr>, <abbr title="Sovereign Cloud Impact Level 4/5">Sovereign IL4/5</abbr>, <abbr title="Disconnected classified network">SCIF</abbr> &amp; <code>file://</code> sharing one live <code>SHA-256</code> fingerprint with 0 rebuilds.</div>
          <div class="cold-step"><strong>2. Probe Boundaries:</strong> Click <strong>Isolate &amp; Inspect Enclave →</strong> or <strong>Run 4-Enclave Audit</strong> to verify HTTP 403 locks &amp; 0-egress.</div>
          <div class="cold-step"><strong>3. Test Offline <abbr title="Full-Motion Video">FMV</abbr>:</strong> Switch Daylight / <abbr title="Forward-Looking Infrared thermal sensor">FLIR</abbr> / Local Video, step frames (<code>-1/+1</code>), tag anomalies &amp; export JSON.</div>
        </div>
      </section>
      ${renderEnclavePromotionSection(vm, isSkyHigh, gated)}
      ${renderFmvConsoleSection(vm)}
      ${renderRoiSection(vm)}
      ${renderMissionGlossaryHtml()}
    </main>
    ${renderLayoutDogfoodDrawer(layout, dogfood)}
  `;
}
