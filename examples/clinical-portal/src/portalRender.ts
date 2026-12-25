import {
  CLINICAL_GLOSSARY,
  CLINICAL_PERSPECTIVES,
  createGuidedTourState,
  createInitialDogfoodState,
  renderDemoGlossaryPanel,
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
import { renderAbacSimulatorSection } from './abacRender.ts';
import type { AbacPolicyDecision, AbacPrincipalProfile } from './abacSimulator.ts';
import type { LiveNetworkProof } from './liveNetworkProof.ts';
import { computePortalCostEstimate, formatPrivateEdgeCost } from './portalData.ts';
import { INSTITUTION_MOUNTS, type InstitutionMountProfile, type SyntheticIntakeCase } from './portalData.ts';
import { PORTAL_ICONS } from './portalInteractions.ts';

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
  { id: 'run-7-probe', prompt: 'Click "Run 7-Probe Proof Now"', why: 'Proves infrastructure row-prefix ABAC blocks cross-hospital patient reads (HTTP 403) before app code runs.', targetSelector: '#btn-cold-start-proof' },
  { id: 'switch-mount', prompt: 'Switch to another hospital prefix', why: 'Watch your real browser URL change while the live SHA-256 bundle fingerprint stays identical.', targetSelector: '#subpath-proof' },
  { id: 'switch-role', prompt: 'Pick a stakeholder lens below', why: 'Compare Designer, Staff Engineer, EM/PM, CTO, Founder/CEO, and CS Researcher impact.', targetSelector: '#role-perspectives' },
]);

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderTopbar(sector: string, dogfoodOpen: boolean): string {
  return `
    <a class="skip-link" href="#top">Skip to main content</a>
    <nav class="topbar" aria-label="Primary Console Navigation">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${PORTAL_ICONS['shield']}</span>
          <span>Build-Once Clinical Portal</span>
        </a>
        <div class="topnav">
          <a href="#subpath-proof">Subpath</a>
          <a href="#abac-proof-results">IAM ABAC</a>
          <a href="#cost-model">Cost</a>
          <a href="#role-perspectives">Roles</a>
          <a href="https://build-once-spa-platform.web.app/defense/">Defense ↗</a>
          <a href="https://build-once-spa-platform.web.app/finance/">Finance ↗</a>
          <a href="https://build-once-spa-platform.web.app/bio/">Bio ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">${escapeHtml(sector)}</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Open navigation menu">${PORTAL_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Console Navigation" hidden>
      <div class="drawer-head">
        <strong>Navigation</strong>
        <button type="button" id="btn-close-drawer" aria-label="Close navigation menu">${PORTAL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="Mobile Console Navigation">
        <a href="#subpath-proof">Subpath Proof</a>
        <a href="#abac-proof-results">IAM ABAC Simulator</a>
        <a href="#cost-model">Private Cloud Cost Model</a>
        <a href="#role-perspectives">Role Perspectives</a>
        <a href="https://build-once-spa-platform.web.app/defense/">Defense FMV Console ↗</a>
        <a href="https://build-once-spa-platform.web.app/finance/">Finance PnL Explorer ↗</a>
        <a href="https://build-once-spa-platform.web.app/bio/">Bio-Imaging &amp; DNA Lab ↗</a>
      </nav>
    </aside>`;
}

/** Pure HTML renderer proving live URL subpath routing, browser SHA-256 verification, and 4-stage ABAC isolation. */
export function renderClinicalPortalHtml(vm: PortalViewModel): string {
  const blockedByGate = vm.activeMount.previewTokenRequired && !vm.previewUnlocked;
  const costEstimate = computePortalCostEstimate(vm.calcTenants, vm.calcSeats);
  const paasMin = computePortalCostEstimate(1, 3).paasAnnual;
  const paasMax = computePortalCostEstimate(15, 40).paasAnnual;

  const dogfood = vm.dogfood ?? createInitialDogfoodState();
  const tour = vm.tour ?? createGuidedTourState();
  const layout = vm.layout ?? resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 });

  return `
    ${renderTopbar(vm.activeMount.sector, dogfood.isOpen)}
    <main class="wrap" id="top">
      <header class="banner">
        <div>
          <div class="kicker">Build-Once-SPA-Platform · Cloud-Agnostic Regulated Residency Proof</div>
          <h1>${escapeHtml(vm.activeMount.name)}</h1>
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
        ${vm.suiteSummary ? `<div class="gate-box pass-banner" id="cold-start-proof-banner" role="status" aria-live="polite"><div><strong>✓ ${escapeHtml(vm.suiteSummary)}</strong></div><a href="#abac-audit-panel" class="pill">View Plain-English Scorecard &amp; 7 Checks ↓</a></div>` : ''}
        <div class="cold-steps">
          <div class="cold-step"><strong>1. Switch Hospital Prefix:</strong> Click any tab in Section 1 and watch your real browser URL + live Web Crypto <code>SHA-256</code> stay byte-identical with 0 rebuilds.</div>
          <div class="cold-step"><strong>2. Drop Admin → Isolated Role:</strong> In Section 2, see all sites in <em>Sky-High Admin</em>, then click <strong>Isolate as Role →</strong> to lock the session to one hospital.</div>
          <div class="cold-step"><strong>3. Attack Neighboring Tenant:</strong> Click <strong>Attempt Cross-Tenant Read</strong> on any redacted row to verify infrastructure policy <code>row-prefix ABAC</code> blocks it (<code>HTTP 403</code>).</div>
        </div>
      </section>
      <section class="panel" id="subpath-proof" aria-label="Multi-Institution Mount Switcher">
        <div class="subhead-row">
          <h2>1. Live Browser Subpath Routing &amp; Real fetch() SHA-256 Proof</h2>
          <button type="button" id="btn-run-probe">${PORTAL_ICONS['refresh']}<span>Re-Run Live fetch() + SHA-256 Check</span></button>
        </div>
        <p class="problem-note"><strong>Watch your browser address bar change:</strong> Clicking any tenant below calls <code>history.pushState()</code> to mount this live page under that institutional prefix (currently <code>${escapeHtml(vm.browserPathname)}</code>) and executes real <code>fetch()</code> probes comparing a hardcoded SPA path against runtime base-path resolution.</p>
        <div class="btn-row" role="tablist" aria-label="Institutional Environments">
          ${INSTITUTION_MOUNTS.map((m) => {
            const on = m.id === vm.activeMount.id;
            return `<button type="button" role="tab" aria-selected="${on}" class="${on ? 'active' : ''}" tabindex="${on ? '0' : '-1'}" data-mount-id="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.mountPrefix)})</button>`;
          }).join('')}
        </div>
        ${blockedByGate
          ? `<div class="gate-box"><div><strong>HTTP 403 Preview Gate Active:</strong> Ephemeral preview <code>${escapeHtml(vm.activeMount.mountPrefix)}</code> blocks unauthenticated viewers at the CDN edge until a signed <code>?preview_token</code> sets an <code>HttpOnly; Secure</code> cookie.</div><button type="button" class="primary" id="btn-unlock-preview">Simulate ?preview_token=clinical-qa-2026 (302 Cookie)</button></div>`
          : vm.activeMount.previewTokenRequired && vm.previewUnlocked
            ? `<div class="gate-box pass-banner" id="preview-unlocked-banner" role="status" aria-live="polite"><div><strong>HTTP 302 → 200 Preview Gate Unlocked:</strong> Edge Function verified <code>?preview_token=clinical-qa-2026</code>, set <code>HttpOnly; Secure; SameSite=Lax</code> cookie <code>preview_session</code>, stripped the token from the URL, and unlocked <code>${escapeHtml(vm.activeMount.mountPrefix)}</code>.</div><button type="button" id="btn-lock-preview">Revoke Cookie (Re-Test 403)</button></div>`
            : ''}
        <div class="diff-grid">
          <div class="diff-card diff-fail">
            <span class="diff-title">${PORTAL_ICONS['xCircle']}<span>Live Browser Probe: Standard Hardcoded SPA</span></span>
            <div class="diff-code">fetch("${escapeHtml(vm.networkProof.brokenUrl)}") → ${escapeHtml(vm.networkProof.brokenHttpStatus)}</div>
            <div>Hardcoded root <code>/assets/</code> paths break on subpaths, forcing a separate CI build per hospital or enclave.</div>
          </div>
          <div class="diff-card diff-pass">
            <span class="diff-title">${PORTAL_ICONS['check']}<span>Live Browser Probe: Build-Once-SPA Runtime</span></span>
            <div class="diff-code">fetch(resolvedBundle) → ${escapeHtml(vm.networkProof.liveHttpStatus)} · ${(vm.networkProof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapeHtml(vm.networkProof.liveSha256)}</div>
            <div>Same byte-for-byte bundle verified live via Web Crypto <code>SHA-256</code> while mounted at <code>${escapeHtml(vm.browserPathname)}</code>.</div>
          </div>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Live Browser URL Path</span><span class="kv-val">${escapeHtml(vm.browserPathname)}</span></div>
          <div class="kv-box"><span class="kv-label">Resolved Asset URL</span><span class="kv-val">${escapeHtml(vm.assetUrl)}</span></div>
          <div class="kv-box"><span class="kv-label">Stamped Commit (version.json)</span><span class="kv-val">${escapeHtml(vm.versionSha)}</span></div>
          <div class="kv-box"><span class="kv-label">Cloud Residency &amp; Auth</span><span class="kv-val">${escapeHtml(vm.activeMount.residency)}</span></div>
        </div>
      </section>
      ${renderAbacSimulatorSection({ viewMode: vm.abacViewMode, activePrincipal: vm.activePrincipal, activeMountId: vm.activeMount.id, cases: vm.cases, auditLog: vm.auditLog, suiteSummary: vm.suiteSummary })}
      <section class="panel" id="cost-model" aria-label="Private Cloud Cost Calculator">
        <h2>3. Interactive Private Cloud Edge vs. Enterprise PaaS + HIPAA BAA Cost Calculator</h2>
        <p class="problem-note"><strong>Why this section exists:</strong> Regulated teams often pay $${paasMin.toLocaleString()}–$${paasMax.toLocaleString()}/yr for Enterprise PaaS plans + HIPAA BAA add-ons + per-seat fees just to host static frontend bundles (default 4 enclaves / 10 seats: $${costEstimate.paasAnnual.toLocaleString()}/yr). Slide your team size below to compare against a cloud-agnostic Private Origin Gate + Edge CDN (zero NAT Gateways, zero external SaaS transit).</p>
        <div class="kv-grid">
          <label class="kv-box"><span class="kv-label">Hospitals / Enclaves (1–15): <strong id="p-tenants-val">${vm.calcTenants}</strong></span><input id="p-tenants" type="range" min="1" max="15" step="1" value="${vm.calcTenants}" aria-valuetext="${vm.calcTenants} hospitals or enclaves (range 1 to 15)" style="width:100%;" /></label>
          <label class="kv-box"><span class="kv-label">Engineering Seats (3–40): <strong id="p-seats-val">${vm.calcSeats}</strong></span><input id="p-seats" type="range" min="3" max="40" step="1" value="${vm.calcSeats}" aria-valuetext="${vm.calcSeats} engineering seats (range 3 to 40)" style="width:100%;" /></label>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Enterprise PaaS + HIPAA BAA</span><span class="kv-val" style="color:#fda4af;" id="p-paas">$${costEstimate.paasAnnual.toLocaleString()}/yr</span></div>
          <div class="kv-box"><span class="kv-label">Private Cloud Edge + Origin Gate</span><span class="kv-val" style="color:#6ee7b7;" id="p-aws">${formatPrivateEdgeCost(costEstimate)}</span></div>
          <div class="kv-box"><span class="kv-label">Estimated Annual Savings</span><span class="kv-val" style="color:#6ee7b7;" id="p-save" aria-live="polite">$${costEstimate.netSavings.toLocaleString()}/yr kept in-account</span></div>
          <div class="kv-box"><span class="kv-label">Source &amp; Portfolio</span><span class="kv-val"><a href="https://github.com/build-once-spa/Build-Once-SPA-Platform" target="_blank" rel="noopener">Build-Once-SPA-Platform ↗</a> · <a href="https://bradleyawodu.com/" target="_blank" rel="noopener">Bradley Awodu ↗</a></span></div>
        </div>
      </section>
      ${renderDemoGlossaryPanel(
        CLINICAL_GLOSSARY,
        'Terminology & Plain-English Reference',
        'Formal expansions & plain-English meanings for Build-Once SPA, Row-Prefix ABAC & private residency',
      )}
    </main>
    ${renderLayoutDogfoodDrawer(layout, dogfood)}
  `;
}
