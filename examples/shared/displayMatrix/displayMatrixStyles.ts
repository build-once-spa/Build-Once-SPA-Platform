/** Shared container-query and Display Matrix responsive layout + box-containment CSS rules for both demos. */
export const DISPLAY_MATRIX_STYLES = `
  main.wrap {
    container-type: inline-size;
    container-name: app-shell;
  }
  [data-layout-mode="mobile-compact"] .topnav,
  [data-layout-mode="tablet-split"] .topnav { display: none; }
  [data-layout-mode="mobile-compact"] .nav-toggle,
  [data-layout-mode="tablet-split"] .nav-toggle { display: inline-flex; }
  [data-layout-mode="desktop-standard"] .topnav,
  [data-layout-mode="desktop-wide"] .topnav { display: flex; }
  [data-layout-mode="desktop-standard"] .nav-toggle,
  [data-layout-mode="desktop-wide"] .nav-toggle { display: none; }
  [data-layout-override="true"] main.wrap {
    max-width: min(100% - 20px, var(--layout-effective-width, 1280px));
    transition: max-width 140ms ease;
  }
  [data-layout-mode="tv-10ft"] .wrap,
  [data-layout-mode="tv-compact"] .wrap { gap: 1.5rem; }
  [data-layout-mode="tv-10ft"] button,
  [data-layout-mode="tv-compact"] button { min-height: 48px; }
  [data-layout-mode="mobile-compact"] .diff-grid,
  [data-layout-mode="mobile-compact"] .split-tables,
  [data-layout-mode="mobile-compact"] .fmv-grid,
  [data-layout-mode="mobile-compact"] .cost-row,
  [data-layout-mode="mobile-compact"] .kv-grid,
  [data-layout-mode="mobile-compact"] .matrix-grid,
  [data-layout-mode="mobile-compact"] .cold-steps,
  [data-layout-mode="mobile-compact"] .glossary-grid,
  [data-layout-mode="mobile-compact"] .pnl-chart-grid,
  [data-layout-mode="mobile-compact"] .role-metrics-grid { grid-template-columns: minmax(0, 1fr); }
  [data-layout-mode="mobile-compact"] .panel { padding: 0.9rem; }
  [data-layout-mode="mobile-compact"] .wrap { width: min(1140px, 100% - 20px); padding: 1.1rem 0 3rem; gap: 0.95rem; }
  [data-layout-mode="mobile-compact"] .topbar-inner { width: min(1248px, 100% - 20px); gap: 0.45rem; }
  [data-layout-mode="mobile-compact"] .topbar .pill,
  [data-layout-mode="mobile-compact"] .topbar .status-pill { display: none; }
  [data-layout-mode="tablet-split"] .diff-grid,
  [data-layout-mode="tablet-split"] .split-tables,
  [data-layout-mode="tablet-split"] .fmv-grid,
  [data-layout-mode="tablet-split"] .cost-row,
  [data-layout-mode="tablet-split"] .pnl-chart-grid { grid-template-columns: minmax(0, 1fr); }
  [data-layout-mode="tablet-split"] .kv-grid,
  [data-layout-mode="tablet-split"] .matrix-grid,
  [data-layout-mode="tablet-split"] .cold-steps,
  [data-layout-mode="tablet-split"] .role-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  [data-layout-mode="tablet-split"] .topbar .pill,
  [data-layout-mode="tablet-split"] .topbar .status-pill { display: none; }
  [data-layout-mode="desktop-wide"] .wrap,
  [data-layout-mode="desktop-wide"] .topbar-inner { width: min(1320px, 100% - 40px); }
  @media (max-width: 1399px) {
    .topbar .pill, .topbar .status-pill { display: none; }
  }
  [data-hero-density="compact"] .banner,
  [data-hero-density="compact"] .hero { padding-bottom: 0.75rem; gap: 0.65rem; }
  [data-hero-density="compact"] h1 { font-size: clamp(1.3rem, 2.4vw, 1.8rem); margin-bottom: 0.3rem; }
  [data-layout-mode] button,
  [data-layout-mode] select,
  [data-layout-mode] a { max-width: 100%; }
  [data-layout-mode] button { white-space: normal; text-align: start; overflow-wrap: anywhere; }
  [data-layout-mode] .topbar button,
  [data-layout-mode] .topbar a,
  [data-layout-mode] .brand { white-space: nowrap; flex-shrink: 0; overflow-wrap: normal; word-break: normal; }
  [data-layout-mode] .badge,
  [data-layout-mode] .badge-chip,
  [data-layout-mode] .http-pill,
  [data-layout-mode] .pk-tag,
  [data-layout-mode] .audit-pass-badge,
  [data-layout-mode] .audit-protected-badge,
  [data-layout-mode] code { max-width: 100%; overflow-wrap: anywhere; word-break: break-word; }
  [data-layout-mode] .pill,
  [data-layout-mode] .status-pill { max-width: 100%; }
  [data-layout-mode] main.wrap .pill,
  [data-layout-mode] main.wrap .status-pill { white-space: normal; overflow-wrap: anywhere; }
  [data-layout-mode] .panel > *,
  [data-layout-mode] .case-row > *,
  [data-layout-mode] .matrix-card > *,
  [data-layout-mode] .diff-card > *,
  [data-layout-mode] .policy-box > *,
  [data-layout-mode] .gate-box > *,
  [data-layout-mode] .gate-banner > *,
  [data-layout-mode] .audit-panel > *,
  [data-layout-mode] .audit-row > *,
  [data-layout-mode] .audit-item > *,
  [data-layout-mode] .banner > *,
  [data-layout-mode] .hero > * { min-width: 0; max-width: 100%; }
  @container app-shell (max-width: 619px) {
    .diff-grid, .split-tables, .fmv-grid, .cost-row, .kv-grid, .matrix-grid, .cold-steps, .glossary-grid, .pnl-chart-grid, .role-metrics-grid { grid-template-columns: minmax(0, 1fr); }
    .panel { padding: 0.9rem; }
  }
  @container app-shell (min-width: 620px) and (max-width: 1000px) {
    .diff-grid, .split-tables, .fmv-grid, .cost-row, .pnl-chart-grid { grid-template-columns: minmax(0, 1fr); }
    .kv-grid, .matrix-grid, .cold-steps, .role-metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
`;
