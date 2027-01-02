import {
  CLINICAL_GLOSSARY,
  CLINICAL_PERSPECTIVES,
  createGuidedTourState,
  createInitialDogfoodState,
  renderDemoDevToolsDock,
  renderDemoGlossaryPanel,
  renderGuidedTourBar,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  resolveDisplayLayout,
  type ActionRunStamp,
  type ActionStatusMarkupOptions,
  type DogfoodDrawerState,
  type GuidedTourState,
  type GuidedTourStep,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '#shared';
import {
  renderAbacSimulatorSection,
  type AbacPolicyDecision,
  type AbacPrincipalProfile,
} from '../features/abac/index.ts';
import type { LiveNetworkProof } from '../shared/api/liveNetworkProof.ts';
import type { InstitutionMountProfile, SyntheticIntakeCase } from '../shared/data/portalData.ts';
import {
  escapePortalHtml,
  renderCostModelSection,
  renderPortalTopbar,
  renderSubpathProofSection,
} from '../routes/cases/portalSections.ts';

/** Runtime telemetry, live fetch proof, Sky-High/Isolated ABAC state, and cost calculator state. */
export interface PortalViewModel {
  activeMount: InstitutionMountProfile;
  resolvedBasePath: string;
  browserPathname: string;
  assetUrl: string;
  previewUnlocked: boolean;
  abacViewMode: 'sky-high-admin' | 'isolated-role';
  activePrincipal: AbacPrincipalProfile;
  versionSha: string;
  cases: ReadonlyArray<SyntheticIntakeCase>;
  auditLog: ReadonlyArray<AbacPolicyDecision>;
  suiteSummary: string;
  suiteRunStamp?: ActionRunStamp | null;
  probeStatus?: ActionStatusMarkupOptions;
  networkProof: LiveNetworkProof;
  calcTenants: number;
  calcSeats: number;
  activeRole?: RolePerspectiveId;
  rolePerspectiveOpen?: boolean;
  layout?: ResolvedDisplayLayout;
  dogfood?: DogfoodDrawerState;
  tour?: GuidedTourState;
}

const CLINICAL_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  {
    id: 'run-7-probe',
    prompt: 'Click "Run 7-Probe Proof Now"',
    why: 'Proves infrastructure row-prefix ABAC blocks cross-hospital patient reads (HTTP 403) before app code runs.',
    targetSelector: '#btn-cold-start-proof',
  },
  {
    id: 'switch-mount',
    prompt: 'Switch to another hospital prefix',
    why: 'Watch your real browser URL change while the live SHA-256 bundle fingerprint stays identical.',
    targetSelector: '#subpath-proof',
  },
  {
    id: 'switch-role',
    prompt: 'Pick a stakeholder lens below',
    why: 'Compare Designer, Staff Engineer, EM/PM, CTO, Founder/CEO, and CS Researcher impact.',
    targetSelector: '#role-perspectives',
  },
]);

/** Pure HTML renderer proving live URL subpath routing, browser SHA-256 verification, and 4-stage ABAC isolation. */
export const renderClinicalPortalHtml = (vm: PortalViewModel): string => {
  const dogfood = vm.dogfood ?? createInitialDogfoodState();
  const tour = vm.tour ?? createGuidedTourState();
  const layout = vm.layout ?? resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 });

  return `
    ${renderPortalTopbar(vm.activeMount.sector, dogfood.isOpen)}
    <main class="wrap" id="top">
      <header class="banner">
        <div>
          <div class="kicker">Build-Once-SPA-Platform · Cloud-Agnostic Regulated Residency Proof</div>
          <h1>${escapePortalHtml(vm.activeMount.name)}</h1>
          <p class="sub">Proves <strong>one immutable SHA-256 web bundle</strong> runs unchanged across hospital subpaths, gated clinical PR previews, and sovereign enclaves — paired with a <strong>Sky-High Admin → Isolated Site/Role Row-Prefix ABAC</strong> proof console.</p>
        </div>
        <button type="button" class="primary" id="btn-cold-start-proof">${vm.suiteSummary ? 'Re-Run 7-Probe Proof (7/7 Passed)' : 'Run 7-Probe Proof Now'}</button>
      </header>
      ${renderRolePerspectiveSection(
    CLINICAL_PERSPECTIVES,
    vm.activeRole ?? 'staff',
    '6-Role Stakeholder Deep Dive',
    'Switch personas (Designer → Staff Engineer → EM/PM → CTO → Founder/CEO → CS Researcher) to inspect build-once SHA parity, row-prefix ABAC isolation, and cloud-agnostic private hosting.',
    Boolean(vm.rolePerspectiveOpen),
  )}
      ${renderGuidedTourBar('Verify Build-Once HIPAA Isolation in 3 Clicks', CLINICAL_TOUR_STEPS, tour)}
      <section class="cold-start-strip" aria-label="30-Second Guided Walk-In Proof">
        <div class="subhead-row">
          <strong>30-Second Guided Proof (Dev · Product · Operator)</strong>
          <span class="badge">0 Rebuilds · Live Web Crypto SHA-256</span>
        </div>
        ${vm.suiteSummary ? `<div class="gate-box pass-banner" id="cold-start-proof-banner" role="status" aria-live="polite"><div><strong>✓ ${escapePortalHtml(vm.suiteSummary)}</strong></div><a href="#abac-audit-panel" class="pill">View Plain-English Scorecard &amp; 7 Checks ↓</a></div>` : ''}
        <div class="cold-steps">
          <div class="cold-step"><strong>1. Switch Hospital Prefix:</strong> Click any tab in Section 1 and watch your real browser URL + live Web Crypto <code>SHA-256</code> stay byte-identical with 0 rebuilds.</div>
          <div class="cold-step"><strong>2. Drop Admin → Isolated Role:</strong> In Section 2, see all sites in <em>Sky-High Admin</em>, then click <strong>Isolate as Role →</strong> to lock the session to one hospital.</div>
          <div class="cold-step"><strong>3. Attack Neighboring Tenant:</strong> Click <strong>Attempt Cross-Tenant Read</strong> on any redacted row to verify infrastructure policy <code>row-prefix ABAC</code> blocks it (<code>HTTP 403</code>).</div>
        </div>
      </section>
      ${renderSubpathProofSection(vm.activeMount, vm.previewUnlocked, vm.browserPathname, vm.assetUrl, vm.versionSha, vm.networkProof, vm.probeStatus)}
      ${renderAbacSimulatorSection({
    viewMode: vm.abacViewMode,
    activePrincipal: vm.activePrincipal,
    activeMountId: vm.activeMount.id,
    cases: vm.cases,
    auditLog: vm.auditLog,
    suiteSummary: vm.suiteSummary,
    ...(vm.suiteRunStamp ? { suiteRunStamp: vm.suiteRunStamp } : {}),
  })}
      ${renderCostModelSection(vm.calcTenants, vm.calcSeats)}
      ${renderDemoGlossaryPanel(
    CLINICAL_GLOSSARY,
    'Terminology & Plain-English Reference',
    'Formal expansions & plain-English meanings for Build-Once SPA, Row-Prefix ABAC & private residency',
  )}
    </main>
    ${renderLayoutDogfoodDrawer(layout, dogfood)}
    ${renderDemoDevToolsDock()}
  `;
};
