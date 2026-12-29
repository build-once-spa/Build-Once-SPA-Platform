import { escapeHtml } from '@openwebclient/ui-kit/dom-utils';
import type { RolePerspectiveId, RolePerspectiveTab } from './types.ts';

/** Renders the top-of-page collapsed-by-default expandable 6-Role Stakeholder Deep Dive (`RFC-005 §4.4`) with all 6 light-DOM `[role="tab"]` buttons. */
export const renderRolePerspectiveSection = (
  tabs: ReadonlyArray<RolePerspectiveTab>,
  activeId: RolePerspectiveId,
  sectionTitle: string,
  sectionSubtitle: string,
  isOpen = false,
): string => {
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return '';

  return `
    <details class="panel role-panel perspective-disclosure" id="role-perspectives" data-glossary-skip="true" aria-label="${escapeHtml(sectionTitle)}"${isOpen ? ' open' : ''}>
      <summary class="perspective-summary">
        <span class="perspective-summary-copy">
          <strong>6-Role Stakeholder Deep Dive</strong> · Viewing as: <strong>${escapeHtml(active.label)}</strong> — ${escapeHtml(active.headline)}
        </span>
        <span class="http-pill perspective-toggle-pill">
          <span class="disclosure-expand-label">Click to Expand</span>
          <span class="disclosure-collapse-label">Click to Collapse</span>
        </span>
      </summary>
      <div class="perspective-body">
        <p class="problem-note">${escapeHtml(sectionSubtitle)}</p>
        <div class="role-tabs" role="tablist" aria-label="Role Perspective Switcher">
          ${tabs
            .map((tab) => {
              const on = tab.id === active.id;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-role-tab="${escapeHtml(tab.id)}">${escapeHtml(tab.label)}</button>`;
            })
            .join('')}
        </div>
        <div class="role-card" role="tabpanel" aria-label="${escapeHtml(active.label)} Perspective">
          <div class="role-head">
            <h3>${escapeHtml(active.headline)}</h3>
            <span class="pill">${escapeHtml(active.focusTag)}</span>
          </div>
          <ul class="role-bullets">
            ${active.bullets.map((line) => `<li>${line}</li>`).join('')}
          </ul>
          <div class="role-metrics-grid">
            ${active.metrics
              .map(
                (m) => `
              <div class="role-metric">
                <span class="role-metric-label">${escapeHtml(m.label)}</span>
                <span class="role-metric-val">${escapeHtml(m.value)}</span>
                <span class="role-metric-delta">${escapeHtml(m.delta)}</span>
              </div>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    </details>`;
};
