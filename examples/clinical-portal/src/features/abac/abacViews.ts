import { PORTAL_ICONS } from '#portal/components/portalInteractions';
import { escapeAbacHtml } from './abacAuditRender.ts';
import { ABAC_PRINCIPALS, formatIamLeadingKeysPolicy } from './abacPrincipals.ts';
import { evaluateAbacAccess } from './abacSimulator.ts';
import type { AbacPolicyDecision, AbacSectionViewModel } from './types.ts';

/** Renders the Sky-High Control-Plane Super-Admin matrix across all tenants and roles. */
export const renderSkyHighView = (vm: AbacSectionViewModel): string => {
  const siteCounts = (siteId: string): number =>
    siteId === '*' ? vm.cases.length : vm.cases.filter((c) => c.institutionId === siteId).length;

  return `
    <div class="subhead-row">
      <h3>Sky-High Control-Plane Inventory — All Sites, Groups &amp; Roles (${vm.cases.length} Shared-Table Rows)</h3>
      <button type="button" class="primary" id="btn-run-boundary-suite">${PORTAL_ICONS['play']}<span>Run Full Boundary Verification Suite (7 Probes)</span></button>
    </div>
    <p class="hint-txt">Start here as a <strong>Control-Plane Super-Admin</strong> seeing every hospital/enclave stored in the same partitioned KV table. Click <strong>Isolate as Role →</strong> on any row below to drop into that user's scoped session and prove they cannot read neighboring partitions.</p>
    <div class="matrix-grid">
      ${ABAC_PRINCIPALS.map(
        (p) => `<div class="matrix-card">
          <div class="matrix-top">
            <strong>${escapeAbacHtml(p.label)}</strong>
            <span class="badge ${p.role === 'super-admin' ? 'completed' : p.role === 'unauthenticated-viewer' ? 'denied' : ''}">${escapeAbacHtml(p.role)}</span>
          </div>
          <div class="matrix-meta">Group: <code>${escapeAbacHtml(p.group)}</code> · Partition: <code>${escapeAbacHtml(p.allowedLeadingKeys.join(', ') || 'NONE (Edge 403)')}</code></div>
          <div class="matrix-meta">Visible Rows: <strong>${p.role === 'unauthenticated-viewer' ? 0 : siteCounts(p.siteId)} / ${vm.cases.length}</strong> · Write: <strong>${p.canWrite ? 'Yes' : 'No'}</strong> · Approve: <strong>${p.canApprove ? 'Yes' : 'No'}</strong></div>
          <button type="button" class="${p.id === vm.activePrincipal.id ? 'active' : ''}" data-impersonate-id="${escapeAbacHtml(p.id)}">Isolate as Role →</button>
        </div>`,
      ).join('')}
    </div>
    <div class="subhead-row"><h3>Full Backing Partitioned KV Single-Table (Unfiltered Super-Admin Ground Truth)</h3></div>
    <div class="case-list">
      ${vm.cases
        .map(
          (c) => `<div class="case-row">
            <div><span class="case-id">${escapeAbacHtml(c.caseId)}</span><strong>${escapeAbacHtml(c.program)}</strong> · <span>${escapeAbacHtml(c.coordinator)}</span> <code class="pk-tag">PK=TENANT#${escapeAbacHtml(c.institutionId)}</code> <code class="pk-tag">GROUP=${escapeAbacHtml(c.group)}</code></div>
            <div><span class="badge ${escapeAbacHtml(c.status)}">${escapeAbacHtml(c.status)}</span> <small>${escapeAbacHtml(c.slaLabel)}</small></div>
          </div>`,
        )
        .join('')}
    </div>
  `;
};

const renderInlineVerdictBanner = (latest: AbacPolicyDecision | undefined): string => {
  if (!latest) return '';

  const cls = latest.allowed ? 'verdict-allow' : 'verdict-deny';
  const statusLabel = latest.allowed ? 'ALLOW' : 'DENY';

  return `
    <div id="abac-last-verdict" class="abac-verdict-banner ${cls}" role="status" aria-live="polite">
      <div class="audit-head">
        <span class="badge ${latest.allowed ? 'completed' : 'denied'}">HTTP ${latest.httpStatus} ${statusLabel}</span>
        <span class="http-pill">${escapeAbacHtml(latest.code)}</span>
        <strong>${escapeAbacHtml(latest.action)}</strong>
        <span>on <code>${escapeAbacHtml(latest.targetCaseId)}</code> (<code>PK=${escapeAbacHtml(latest.targetPk)}</code>)</span>
      </div>
      <div class="audit-impact">${escapeAbacHtml(latest.plainExplanation)}</div>
      <div class="audit-tech">Condition: <code>${escapeAbacHtml(latest.evaluatedCondition)}</code></div>
    </div>`;
};

/** Renders the isolated single-role ABAC boundary probe table. */
export const renderIsolatedRoleView = (vm: AbacSectionViewModel): string => {
  const p = vm.activePrincipal;
  const targetSiteId = vm.activeMountId ?? (p.siteId === '*' ? 'hospital-north' : p.siteId);
  const allowedRows = vm.cases.filter((c) => evaluateAbacAccess(p, c, 'GetItem').allowed);
  const blockedRows = vm.cases.filter((c) => !evaluateAbacAccess(p, c, 'GetItem').allowed);

  return `
    <div class="btn-row" role="group" aria-label="Impersonate Principal Role">
      ${ABAC_PRINCIPALS.filter((x) => x.id !== 'super-admin')
        .map(
          (item) => `<button type="button" aria-pressed="${item.id === p.id}" class="${item.id === p.id ? 'active' : ''}" data-impersonate-id="${escapeAbacHtml(item.id)}">${escapeAbacHtml(item.label)}</button>`,
        )
        .join('')}
    </div>
    <div class="policy-box">
      <div><strong>Active Caller:</strong> ${escapeAbacHtml(p.label)} · Group: <code>${escapeAbacHtml(p.group)}</code> · Role: <code>${escapeAbacHtml(p.role)}</code></div>
      <div class="diff-code">${escapeAbacHtml(formatIamLeadingKeysPolicy(p))}</div>
      <div class="btn-row">
        <button type="button" class="primary" id="btn-add-case">${PORTAL_ICONS['plus']}<span>Test PutItem (Write into ${escapeAbacHtml(targetSiteId)})</span></button>
        <button type="button" id="btn-run-boundary-suite">${PORTAL_ICONS['play']}<span>Run Full 7-Probe Boundary Suite</span></button>
      </div>
      ${renderInlineVerdictBanner(vm.auditLog[0])}
    </div>
    <div class="split-tables">
      <div class="partition-col allow-col">
        <h3>Visible &amp; Allowed in Active Scope (${allowedRows.length} / ${vm.cases.length} rows)</h3>
        ${
          allowedRows.length === 0
            ? '<div class="audit-empty">0 rows visible — this principal is blocked from reading any partition (Edge HTTP 403).</div>'
            : allowedRows
                .map(
                  (c) => `<div class="case-row">
                    <div>
                      <span class="case-id">${escapeAbacHtml(c.caseId)}</span><strong>${escapeAbacHtml(c.program)}</strong>
                      <div class="matrix-meta"><code class="pk-tag">PK=TENANT#${escapeAbacHtml(c.institutionId)}</code> · <span class="badge ${escapeAbacHtml(c.status)}">${escapeAbacHtml(c.status)}</span></div>
                    </div>
                    <div class="btn-row">
                      <button type="button" data-probe-action="GetItem" data-probe-case="${escapeAbacHtml(c.caseId)}">${PORTAL_ICONS['check']}<span>Test Read</span></button>
                      <button type="button" data-probe-action="UpdateStatus" data-probe-case="${escapeAbacHtml(c.caseId)}">Approve Status</button>
                    </div>
                  </div>`,
                )
                .join('')
        }
      </div>
      <div class="partition-col block-col">
        <h3>Partition-Blocked in SAME Shared Table (${blockedRows.length} rows — Click to Attack)</h3>
        ${
          blockedRows.length === 0
            ? '<div class="audit-empty">Super-Admin has break-glass access to all partitions. Select a site role above to inspect isolation.</div>'
            : blockedRows
                .map(
                  (c) => `<div class="case-row blocked-row">
                    <div>
                      <span class="case-id">${escapeAbacHtml(c.caseId)}</span><strong>[REDACTED BY IAM LEADINGKEYS]</strong>
                      <div class="matrix-meta"><code class="pk-tag">PK=TENANT#${escapeAbacHtml(c.institutionId)}</code> · Group: <code>${escapeAbacHtml(c.group)}</code></div>
                    </div>
                    <button type="button" class="danger-btn" data-probe-action="GetItem" data-probe-case="${escapeAbacHtml(c.caseId)}">Attempt Cross-Tenant Read</button>
                  </div>`,
                )
                .join('')
        }
      </div>
    </div>
  `;
};
