import {
  ACTION_FEEDBACK_STYLES,
  DEMO_LIGHT_THEME_STYLES,
  DISPLAY_MATRIX_STYLES,
  LAYOUT_DOGFOOD_STYLES,
} from '#shared';
import { PNL_BASE_STYLES } from './pnlBaseStyles.ts';

/** Component styles for the 50K virtualized PnL pivot grid, dual charts, and measured benchmark cards. */
export const PNL_EXPLORER_STYLES = `${PNL_BASE_STYLES}
  .cold-start-strip { background: var(--surface); border: 1px solid var(--rim); box-shadow: var(--rim-specular); border-radius: 14px; padding: 0.85rem 1.1rem; display: grid; gap: 0.6rem; font-size: 0.83rem; min-width: 0; }
  .cold-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(235px, 100%), 1fr)); gap: 0.6rem; }
  .cold-step { background: var(--surface-inset); border: 1px solid var(--rim); border-radius: 10px; padding: 0.65rem 0.8rem; color: var(--text-muted); line-height: 1.48; min-width: 0; }
  .cold-step strong { color: var(--text); }
  .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr)); gap: 0.7rem; }
  .kv-box { background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular); border-radius: 11px; padding: 0.72rem 0.88rem; min-width: 0; }
  .kv-label { display: block; font: 600 0.67rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase; letter-spacing: 0.09em; color: var(--text-dim); margin-bottom: 0.22rem; }
  .kv-val { font: 600 0.86rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: var(--text); word-break: break-word; overflow-wrap: anywhere; }
  .pnl-pos { color: #6ee7b7; }
  .pnl-neg { color: #fda4af; }
  .pivot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.58rem; }
  .pivot-card {
    background: var(--surface-inset); border: 1px solid var(--rim); border-radius: 11px;
    padding: 0.65rem 0.78rem; display: grid; gap: 0.28rem; min-width: 0; text-align: start;
  }
  .pivot-card.selected { border-color: var(--accent); background: rgba(16, 185, 129, 0.08); }
  .pivot-card-head { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; font-size: 0.82rem; font-weight: 600; color: var(--text); }
  .pivot-card-meta { font: 500 0.73rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: var(--text-muted); }
  .filter-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; min-width: 0; }
  .search-input {
    flex: 1 1 210px; min-width: 0; min-height: 40px; padding: 0.45rem 0.78rem; border-radius: 9px;
    border: 1px solid var(--rim-strong); background: var(--surface-inset); color: var(--text);
    font: 500 0.83rem ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .vgrid-shell { border: 1px solid var(--rim-strong); border-radius: 12px; background: var(--surface-inset); overflow-x: auto; min-width: 0; max-width: 100%; }
  .vgrid-inner { min-width: 920px; width: 100%; }
  .vgrid-head, .vgrid-row {
    display: grid; grid-template-columns: 92px 86px 82px minmax(132px, 1fr) 64px 94px 118px 82px 86px;
    align-items: center; gap: 0.35rem; padding: 0 0.75rem;
  }
  .vgrid-head {
    position: sticky; top: 0; z-index: 5; min-height: 40px;
    background: #141722; border-bottom: 1px solid var(--rim-strong);
  }
  .vgrid-sort-btn {
    min-height: 32px; padding: 0.2rem 0.35rem; border: 0; background: transparent;
    color: var(--text-muted); font: 600 0.69rem ui-monospace, SFMono-Regular, Menlo, monospace;
    text-transform: uppercase; letter-spacing: 0.06em; justify-content: flex-start;
  }
  .vgrid-sort-btn:hover, .vgrid-sort-btn.active-sort { color: #6ee7b7; background: rgba(16, 185, 129, 0.09); }
  .vgrid-viewport { height: 340px; overflow-y: auto; position: relative; }
  .vgrid-spacer { position: relative; width: 100%; }
  .vgrid-rows-layer { position: absolute; top: 0; left: 0; right: 0; will-change: transform; }
  .vgrid-row { height: 34px; border-bottom: 1px solid var(--demo-w-050, rgba(255, 255, 255, 0.05)); font-size: 0.79rem; color: var(--text); }
  .vgrid-row:hover { background: var(--demo-w-030, rgba(255, 255, 255, 0.03)); }
  .vcell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vcell.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .vcell.num { text-align: right; }
  .vgrid-empty { padding: 2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.85rem; }
  .hit-pill {
    display: inline-flex; padding: 0.12rem 0.42rem; border-radius: 999px;
    font: 600 0.66rem ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .hit-yes { background: rgba(16, 185, 129, 0.14); color: #6ee7b7; }
  .hit-no { background: rgba(148, 163, 184, 0.14); color: var(--text-muted); }
  .pnl-chart-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.85rem; }
  .pnl-chart-grid.single { grid-template-columns: minmax(0, 1fr); }
  .chart-card {
    background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular);
    border-radius: 12px; padding: 0.88rem 0.95rem; display: grid; gap: 0.55rem; min-width: 0;
  }
  .chart-canvas { width: 100%; height: 240px; display: block; border-radius: 8px; border: 1px solid var(--rim); }
  .chart-caption { font: 500 0.68rem ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text-dim); font-variant-numeric: tabular-nums; }
  .chart-legend { display: flex; flex-wrap: wrap; gap: 0.65rem; font: 500 0.73rem ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text-muted); }
  .legend-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-inline-end: 0.32rem; vertical-align: middle; }
  .diff-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.8rem; }
  .diff-card { border-radius: 12px; padding: 0.9rem 1rem; display: grid; gap: 0.4rem; font-size: 0.83rem; color: var(--text-muted); box-shadow: var(--rim-specular); min-width: 0; }
  .diff-fail { background: var(--danger-soft); border: 1px solid rgba(244, 63, 94, 0.26); }
  .diff-pass { background: rgba(16, 185, 129, 0.07); border: 1px solid rgba(16, 185, 129, 0.26); }
  .diff-title { display: inline-flex; align-items: center; gap: 0.4rem; font: 600 0.71rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase; letter-spacing: 0.09em; }
  .diff-fail .diff-title { color: #fda4af; }
  .diff-pass .diff-title { color: #6ee7b7; }
  .diff-code { font: 500 0.76rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; background: rgba(9, 10, 15, 0.86); border: 1px solid var(--rim); color: var(--text); padding: 0.48rem 0.68rem; border-radius: 8px; word-break: break-word; overflow-wrap: anywhere; }
  @media (max-width: 1023px) {
    .topnav { display: none; }
    .nav-toggle { display: inline-flex; }
  }
  @media (max-width: 860px) {
    .diff-grid, .pnl-chart-grid { grid-template-columns: minmax(0, 1fr); }
    .panel { padding: 1rem; }
  }
  [data-layout-mode="mobile-compact"] .brand { font-size: 0.76rem; gap: 0.36rem; }
  [data-layout-mode="mobile-compact"] .brand-mark { width: 24px; height: 24px; }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
  }
  @media (forced-colors: active) {
    .panel, .kv-box, .pivot-card, .chart-card, .diff-card, .cold-start-strip, button, .pill, .http-pill { border: 1px solid CanvasText; box-shadow: none; }
  }
${ACTION_FEEDBACK_STYLES}
${DISPLAY_MATRIX_STYLES}
${LAYOUT_DOGFOOD_STYLES}
${DEMO_LIGHT_THEME_STYLES}
`;
