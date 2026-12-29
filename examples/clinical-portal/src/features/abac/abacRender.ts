import { actionStatusView, renderActionStatus } from '#shared';
import { PORTAL_ICONS } from '#portal/components/portalInteractions';
import { renderAbacAuditTrace, renderAbacPmScorecard } from './abacAuditRender.ts';
import { renderIsolatedRoleView, renderSkyHighView } from './abacViews.ts';
import type { AbacSectionViewModel } from './types.ts';

/** Renders the 4-stage Overview-to-Isolation ABAC Simulator (Sky-High Admin -> Isolated Role -> Active Probes -> Blast-Radius Contrast). */
export const renderAbacSimulatorSection = (vm: AbacSectionViewModel): string => {
  const isSkyHigh = vm.viewMode === 'sky-high-admin';
  const suiteStatus = actionStatusView(vm.suiteRunStamp);

  return `
    <section class="panel" id="abac-proof-results" aria-label="Tenant Isolation and ABAC Demo">
      <div class="subhead-row">
        <h2>2. Interactive Tenant Isolation &amp; IAM LeadingKeys ABAC Simulator</h2>
        <div class="btn-row" role="tablist" aria-label="ABAC Simulator View Mode">
          <button type="button" role="tab" aria-selected="${isSkyHigh}" class="${isSkyHigh ? 'active' : ''}" tabindex="${isSkyHigh ? '0' : '-1'}" data-abac-view="sky-high-admin">Sky-High Admin View (All Sites · Roles)</button>
          <button type="button" role="tab" aria-selected="${!isSkyHigh}" class="${!isSkyHigh ? 'active' : ''}" tabindex="${!isSkyHigh ? '0' : '-1'}" data-abac-view="isolated-role">Isolated Role &amp; Boundary Tester</button>
        </div>
      </div>
      <div class="diff-grid">
        <div class="diff-card diff-fail">
          <span class="diff-title">${PORTAL_ICONS['xCircle']}<span>Without IAM LeadingKeys (Naive App-Layer Filter)</span></span>
          <div>If a shared multi-hospital API relies only on <code>WHERE tenant_id = ?</code> in app code, <strong>one forgotten filter bug</strong> leaks every other hospital's records from the shared database.</div>
        </div>
        <div class="diff-card diff-pass">
          <span class="diff-title">${PORTAL_ICONS['check']}<span>With Infrastructure Row-Prefix ABAC (Storage Policy Boundary)</span></span>
          <div><strong>Plain English:</strong> Every role's cloud session is cryptographically locked to one partition key prefix (e.g. <code>TENANT#hospital-north</code>). The storage policy layer rejects cross-tenant reads (<code>HTTP 403</code>) even if app code has a bug.</div>
        </div>
      </div>
      ${isSkyHigh ? renderSkyHighView(vm) : renderIsolatedRoleView(vm)}
      <div class="audit-panel" id="abac-audit-panel" aria-label="Live IAM Policy Evaluation Trace" aria-live="polite" aria-atomic="false">
        <div class="subhead-row"><h3>Live Product Security Scorecard &amp; IAM Policy Audit Trace</h3>${renderActionStatus('abac-suite-status', suiteStatus)}</div>
        ${renderAbacPmScorecard(vm.suiteSummary, vm.auditLog)}
        ${renderAbacAuditTrace(vm.auditLog)}
      </div>
    </section>
  `;
};
