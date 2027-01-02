import {
  DEFAULT_ARCHITECT_SITE_URL,
  DEFAULT_PLATFORM_REPO_URL,
  escapeHtml,
  renderActionStatus,
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  resolveShellNavLabel,
  type ActionStatusMarkupOptions,
  type ShellNavTranslator,
} from '#shared';
import type { LiveNetworkProof } from '#portal/shared/api/liveNetworkProof';
import {
  INSTITUTION_MOUNTS,
  computePortalCostEstimate,
  formatPrivateEdgeCost,
  type InstitutionMountProfile,
} from '#portal/shared/data/portalData';
import { PORTAL_ICONS } from '#portal/components/portalInteractions';
import { resolvePortalLabel, type PortalTranslator } from './portalCopy.ts';

/** Escapes HTML special characters for safe Clinical Portal template output. */
export const escapePortalHtml = escapeHtml;

/** Renders the Clinical Portal topbar and mobile navigation drawer. */
export const renderPortalTopbar = (sector: string, dogfoodOpen: boolean, tShell?: ShellNavTranslator, tPortal?: PortalTranslator): string => {
  return `
    <a class="skip-link" href="#top">${resolveShellNavLabel('shell.skipToMain', tShell)}</a>
    <nav class="topbar" aria-label="${resolveShellNavLabel('shell.primaryNavAria', tShell)}">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${PORTAL_ICONS['shield']}</span>
          <span>${resolvePortalLabel('portal.brandTitle', tPortal)}</span>
        </a>
        <div class="topnav">
          <a href="#subpath-proof">${resolvePortalLabel('portal.navSubpath', tPortal)}</a>
          <a href="#abac-proof-results">${resolvePortalLabel('portal.navAbac', tPortal)}</a>
          <a href="#cost-model">${resolvePortalLabel('portal.navCost', tPortal)}</a>
          <a href="#role-perspectives">${resolvePortalLabel('portal.navRoles', tPortal)}</a>
          <a href="https://build-once-spa-platform.web.app/defense/">${resolvePortalLabel('portal.navDefense', tPortal)}</a>
          <a href="https://build-once-spa-platform.web.app/finance/">${resolvePortalLabel('portal.navFinance', tPortal)}</a>
          <a href="https://build-once-spa-platform.web.app/bio/">${resolvePortalLabel('portal.navBio', tPortal)}</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">${escapePortalHtml(sector)}</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="${resolveShellNavLabel('shell.openMenuAria', tShell)}">${PORTAL_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="${resolveShellNavLabel('shell.drawerAria', tShell)}" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel('shell.drawerTitle', tShell)}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel('shell.closeMenuAria', tShell)}">${PORTAL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="${resolveShellNavLabel('shell.mobileNavAria', tShell)}">
        <a href="#subpath-proof">${resolvePortalLabel('portal.drawerSubpath', tPortal)}</a>
        <a href="#abac-proof-results">${resolvePortalLabel('portal.drawerAbac', tPortal)}</a>
        <a href="#cost-model">${resolvePortalLabel('portal.drawerCost', tPortal)}</a>
        <a href="#role-perspectives">${resolvePortalLabel('portal.drawerRoles', tPortal)}</a>
        <a href="https://build-once-spa-platform.web.app/defense/">${resolvePortalLabel('portal.drawerDefense', tPortal)}</a>
        <a href="https://build-once-spa-platform.web.app/finance/">${resolvePortalLabel('portal.drawerFinance', tPortal)}</a>
        <a href="https://build-once-spa-platform.web.app/bio/">${resolvePortalLabel('portal.drawerBio', tPortal)}</a>
      </nav>
    </aside>`;
};

/** Renders Section 1: Live browser subpath routing and fetch() SHA-256 verification. */
export const renderSubpathProofSection = (
  activeMount: InstitutionMountProfile,
  previewUnlocked: boolean,
  browserPathname: string,
  assetUrl: string,
  versionSha: string,
  networkProof: LiveNetworkProof,
  probeStatus?: ActionStatusMarkupOptions,
  tPortal?: PortalTranslator,
): string => {
  const blockedByGate = activeMount.previewTokenRequired && !previewUnlocked;

  return `
      <section class="panel" id="subpath-proof" aria-label="${resolvePortalLabel('portal.subpathSectionAria', tPortal)}">
        <div class="subhead-row">
          <h2>${resolvePortalLabel('portal.subpathHeading', tPortal)}</h2>
          <button type="button" id="btn-run-probe">${PORTAL_ICONS['refresh']}<span data-action-label>${resolvePortalLabel('portal.rerunProbeBtn', tPortal)}</span></button>
        </div>
        ${renderActionStatus('probe-status', probeStatus ?? {})}
        <p class="problem-note"><strong>Watch your browser address bar change:</strong> Clicking any tenant below calls <code>history.pushState()</code> to mount this live page under that institutional prefix (currently <code>${escapePortalHtml(browserPathname)}</code>) and executes real <code>fetch()</code> probes comparing a hardcoded SPA path against runtime base-path resolution.</p>
        <div class="btn-row" role="tablist" aria-label="${resolvePortalLabel('portal.environmentsTablistAria', tPortal)}">
          ${INSTITUTION_MOUNTS.map((m) => {
            const on = m.id === activeMount.id;
            return `<button type="button" role="tab" aria-selected="${on}" class="${on ? 'active' : ''}" tabindex="${on ? '0' : '-1'}" data-mount-id="${escapePortalHtml(m.id)}">${escapePortalHtml(m.name)} (${escapePortalHtml(m.mountPrefix)})</button>`;
          }).join('')}
        </div>
        ${blockedByGate
          ? `<div class="gate-box"><div><strong>HTTP 403 Preview Gate Active:</strong> Ephemeral preview <code>${escapePortalHtml(activeMount.mountPrefix)}</code> blocks unauthenticated viewers at the CDN edge until a signed <code>?preview_token</code> sets an <code>HttpOnly; Secure</code> cookie.</div><button type="button" class="primary" id="btn-unlock-preview">${resolvePortalLabel('portal.unlockPreviewBtn', tPortal)}</button></div>`
          : activeMount.previewTokenRequired && previewUnlocked
            ? `<div class="gate-box pass-banner" id="preview-unlocked-banner" role="status" aria-live="polite"><div><strong>HTTP 302 → 200 Preview Gate Unlocked:</strong> Edge Function verified <code>?preview_token=clinical-qa-2026</code>, set <code>HttpOnly; Secure; SameSite=Lax</code> cookie <code>preview_session</code>, stripped the token from the URL, and unlocked <code>${escapePortalHtml(activeMount.mountPrefix)}</code>.</div><button type="button" id="btn-lock-preview">${resolvePortalLabel('portal.lockPreviewBtn', tPortal)}</button></div>`
            : ''}
        <div class="diff-grid">
          <div class="diff-card diff-fail">
            <span class="diff-title">${PORTAL_ICONS['xCircle']}<span>${resolvePortalLabel('portal.probeFailTitle', tPortal)}</span></span>
            <div class="diff-code" id="probe-broken-status">fetch("${escapePortalHtml(networkProof.brokenUrl)}") → ${escapePortalHtml(networkProof.brokenHttpStatus)}</div>
            <div>Hardcoded root <code>/assets/</code> paths break on subpaths, forcing a separate CI build per hospital or enclave.</div>
          </div>
          <div class="diff-card diff-pass">
            <span class="diff-title">${PORTAL_ICONS['check']}<span>${resolvePortalLabel('portal.probePassTitle', tPortal)}</span></span>
            <div class="diff-code" id="probe-live-status">fetch(resolvedBundle) → ${escapePortalHtml(networkProof.liveHttpStatus)} · ${(networkProof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapePortalHtml(networkProof.liveSha256)}</div>
            <div>Same byte-for-byte bundle verified live via Web Crypto <code>SHA-256</code> while mounted at <code>${escapePortalHtml(browserPathname)}</code>.</div>
          </div>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Live Browser URL Path</span><span class="kv-val">${escapePortalHtml(browserPathname)}</span></div>
          <div class="kv-box"><span class="kv-label">Resolved Asset URL</span><span class="kv-val">${escapePortalHtml(assetUrl)}</span></div>
          <div class="kv-box"><span class="kv-label">Stamped Commit (version.json)</span><span class="kv-val" id="probe-version-sha">${escapePortalHtml(versionSha)}</span></div>
          <div class="kv-box"><span class="kv-label">Cloud Residency &amp; Auth</span><span class="kv-val">${escapePortalHtml(activeMount.residency)}</span></div>
        </div>
      </section>`;
};

/** Renders Section 3: Interactive Private Cloud Edge vs. Enterprise PaaS cost calculator. */
export const renderCostModelSection = (calcTenants: number, calcSeats: number, tPortal?: PortalTranslator): string => {
  const costEstimate = computePortalCostEstimate(calcTenants, calcSeats);
  const paasMin = computePortalCostEstimate(1, 3).paasAnnual;
  const paasMax = computePortalCostEstimate(15, 40).paasAnnual;

  return `
      <section class="panel" id="cost-model" aria-label="${resolvePortalLabel('portal.costSectionAria', tPortal)}">
        <h2>${resolvePortalLabel('portal.costHeading', tPortal)}</h2>
        <p class="problem-note"><strong>Why this section exists:</strong> Regulated teams often pay $${paasMin.toLocaleString()}–$${paasMax.toLocaleString()}/yr for Enterprise PaaS plans + HIPAA BAA add-ons + per-seat fees just to host static frontend bundles (default 4 enclaves / 10 seats: $${costEstimate.paasAnnual.toLocaleString()}/yr). Slide your team size below to compare against a cloud-agnostic Private Origin Gate + Edge CDN (zero NAT Gateways, zero external SaaS transit).</p>
        <div class="kv-grid">
          <label class="kv-box"><span class="kv-label">Hospitals / Enclaves (1–15): <strong id="p-tenants-val">${calcTenants}</strong></span><input id="p-tenants" type="range" min="1" max="15" step="1" value="${calcTenants}" aria-valuetext="${calcTenants} hospitals or enclaves (range 1 to 15)" style="width:100%;" /></label>
          <label class="kv-box"><span class="kv-label">Engineering Seats (3–40): <strong id="p-seats-val">${calcSeats}</strong></span><input id="p-seats" type="range" min="3" max="40" step="1" value="${calcSeats}" aria-valuetext="${calcSeats} engineering seats (range 3 to 40)" style="width:100%;" /></label>
        </div>
        <div class="kv-grid">
          <div class="kv-box"><span class="kv-label">Enterprise PaaS + HIPAA BAA</span><span class="kv-val" style="color:#fda4af;" id="p-paas">$${costEstimate.paasAnnual.toLocaleString()}/yr</span></div>
          <div class="kv-box"><span class="kv-label">Private Cloud Edge + Origin Gate</span><span class="kv-val" style="color:#6ee7b7;" id="p-aws">${formatPrivateEdgeCost(costEstimate)}</span></div>
          <div class="kv-box"><span class="kv-label">Estimated Annual Savings</span><span class="kv-val" style="color:#6ee7b7;" id="p-save" aria-live="polite">$${costEstimate.netSavings.toLocaleString()}/yr kept in-account</span></div>
          <div class="kv-box"><span class="kv-label">Source &amp; Portfolio</span><span class="kv-val"><a href="${DEFAULT_PLATFORM_REPO_URL}" target="_blank" rel="noopener">${resolvePortalLabel('portal.sourceRepoLink', tPortal)}</a> · <a href="${DEFAULT_ARCHITECT_SITE_URL}" target="_blank" rel="noopener">${resolvePortalLabel('portal.architectLink', tPortal)}</a></span></div>
        </div>
      </section>`;
};
