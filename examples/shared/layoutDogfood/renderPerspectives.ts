import type { RolePerspectiveId, RolePerspectiveTab } from './types.ts';

function escapePerspectiveText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Renders the top-of-page collapsed-by-default expandable 6-Role Stakeholder Deep Dive (`RFC-005 §4.4`) with all 6 light-DOM `[role="tab"]` buttons. */
export function renderRolePerspectiveSection(
  tabs: ReadonlyArray<RolePerspectiveTab>,
  activeId: RolePerspectiveId,
  sectionTitle: string,
  sectionSubtitle: string,
  isOpen = false,
): string {
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return '';

  return `
    <details class="panel role-panel perspective-disclosure" id="role-perspectives" data-glossary-skip="true" aria-label="${escapePerspectiveText(sectionTitle)}"${isOpen ? ' open' : ''}>
      <summary class="perspective-summary">
        <span class="perspective-summary-copy">
          <strong>6-Role Stakeholder Deep Dive</strong> · Viewing as: <strong>${escapePerspectiveText(active.label)}</strong> — ${escapePerspectiveText(active.headline)}
        </span>
        <span class="http-pill perspective-toggle-pill">
          <span class="disclosure-expand-label">Click to Expand</span>
          <span class="disclosure-collapse-label">Click to Collapse</span>
        </span>
      </summary>
      <div class="perspective-body">
        <p class="problem-note">${escapePerspectiveText(sectionSubtitle)}</p>
        <div class="role-tabs" role="tablist" aria-label="Role Perspective Switcher">
          ${tabs
            .map((tab) => {
              const on = tab.id === active.id;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-role-tab="${escapePerspectiveText(tab.id)}">${escapePerspectiveText(tab.label)}</button>`;
            })
            .join('')}
        </div>
        <div class="role-card" role="tabpanel" aria-label="${escapePerspectiveText(active.label)} Perspective">
          <div class="role-head">
            <h3>${escapePerspectiveText(active.headline)}</h3>
            <span class="pill">${escapePerspectiveText(active.focusTag)}</span>
          </div>
          <ul class="role-bullets">
            ${active.bullets.map((line) => `<li>${line}</li>`).join('')}
          </ul>
          <div class="role-metrics-grid">
            ${active.metrics
              .map(
                (m) => `
              <div class="role-metric">
                <span class="role-metric-label">${escapePerspectiveText(m.label)}</span>
                <span class="role-metric-val">${escapePerspectiveText(m.value)}</span>
                <span class="role-metric-delta">${escapePerspectiveText(m.delta)}</span>
              </div>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    </details>`;
}
